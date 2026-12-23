// Phase B retry: the 3 failures. Trim names in catalog lookup; try alternates for white-reserve.
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
const cat = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/pb-master-catalog.json', 'utf8'));
const byName = new Map(cat.map((c) => [c.name.trim(), c]));
const tries = {
  'kotak-white-reserve': ['Kotak White Reserve Credit Card'],
  'kotak-league-platinum': ['Kotak League Platinum Credit Card'],
  'indusind-tiger': ['IndusInd Bank Tiger Credit Card'],
};
const W = 640, H = 404;
async function fetchImg(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8', referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  return buf;
}
async function processPb(buf) {
  let img = sharp(buf).flatten({ background: '#ffffff' });
  try { img = sharp(await img.trim({ threshold: 20 }).toBuffer()).flatten({ background: '#ffffff' }); } catch (e) {}
  const inner = await img.resize({ width: W - 24, height: H - 24, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
    .composite([{ input: inner, gravity: 'centre' }])
    .sharpen({ sigma: 0.8 })
    .webp({ quality: 85 })
    .toBuffer();
}
const dataPath = 'D:/project/website/data/credit-cards.json';
const doc = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
for (const card of doc.cards) {
  const names = tries[card.id];
  if (!names) continue;
  let ok = false;
  for (const n of names) {
    const entry = byName.get(n);
    if (!entry) { console.log(card.id, 'no entry', n); continue; }
    try {
      const buf = await fetchImg(entry.img);
      const meta = await sharp(buf).metadata();
      console.log(card.id, 'src', meta.width + 'x' + meta.height, buf.length + 'B', entry.img.slice(-50));
      if (buf.length < 5000 || (meta.width || 0) < 300) { console.log('  too small, trying next'); continue; }
      const out = await processPb(buf);
      const key = 'media/site/cards/v2/' + card.id + '.webp';
      await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
      card.image_url = 'https://saralhelp.com/' + key;
      card.image_source = 'paisabazaar.com ' + entry.img;
      console.log('  UPLOADED', out.length + 'B');
      ok = true;
      break;
    } catch (e) { console.log('  ERR', String(e).slice(0, 80)); }
  }
  if (!ok) console.log(card.id, 'STILL FAILED — kept v1');
}
fs.writeFileSync(dataPath, JSON.stringify(doc, null, 2) + '\n');
console.log('done');
