// Fan art upgrade: 3 card renders from cardexpert.in -> cards/v4 keys (cover-fill 640x404).
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const SRC = {
  'hdfc-tata-neu-infinity': 'https://cardexpert.in/wp-content/uploads/2025/07/hdfc-bank-tata-neu-credit-card.jpg',
  'federal-scapia': 'https://cardexpert.in/wp-content/uploads/2025/08/scapia-federal-bank-credit-card.jpg',
  'sbi-cashback': 'https://cardexpert.in/wp-content/uploads/2022/12/sbi-cashback-credit-card.jpg',
};
const W = 640, H = 404;
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const parts = [];
for (const [id, url] of Object.entries(SRC)) {
  const r = await fetch(url, { headers: { 'user-agent': UA, referer: 'https://cardexpert.in/' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) { console.log(id, 'HTTP', r.status); continue; }
  const b = Buffer.from(await r.arrayBuffer());
  const out = await sharp(b).resize(W, H, { fit: 'cover' }).sharpen({ sigma: 0.8 }).webp({ quality: 85 }).toBuffer();
  const key = 'media/site/cards/v4/' + id + '.webp';
  await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
  const card = doc.cards.find((c) => c.id === id);
  card.image_url = 'https://saralhelp.com/' + key;
  card.image_source = 'cardexpert.in ' + url.split('/').pop() + ' (frame-filled 2026-12-24)';
  console.log(id, '->', key, out.length + 'B');
  const chk = await sharp(out).resize({ width: 280, height: 200, fit: 'inside' }).png().toBuffer();
  parts.push(await sharp({ create: { width: 290, height: 226, channels: 4, background: '#0a1017' } })
    .composite([{ input: chk, left: 5, top: 2 }]).png().toBuffer());
}
fs.writeFileSync('D:/project/website/data/credit-cards.json', JSON.stringify(doc, null, 2) + '\n');
const comps = parts.map((p, j) => ({ input: p, left: j * 296 + 3, top: 3 }));
await sharp({ create: { width: parts.length * 296 + 6, height: 232, channels: 3, background: '#141414' } })
  .composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/cards-v4-fan.png');
console.log('done');
