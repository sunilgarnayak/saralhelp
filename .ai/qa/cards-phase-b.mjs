// Phase B: download PB images for explicitly mapped cards, process to 640x404 white canvas,
// upload media/site/cards/v2/<id>.webp, update data JSON. Kept cards: blur-check + sharpen only if needed.
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
const cat = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/pb-master-catalog.json', 'utf8'));
const byName = new Map(cat.map((c) => [c.name, c]));
// id -> exact catalog name
const MAP = {
  'hdfc-infinia-metal': 'HDFC Infinia Credit Card',
  'hdfc-diners-black-metal': 'HDFC Diners Club Black Metal Edition Credit Card',
  'hdfc-regalia-gold': 'HDFC Regalia Gold Credit Card',
  'hdfc-millennia': 'HDFC Millennia Credit Card',
  'hdfc-tata-neu-infinity': 'Tata Neu Infinity HDFC Bank Credit Card',
  'hdfc-swiggy': 'Swiggy HDFC Bank Credit Card',
  'icici-emeralde-private-metal': 'ICICI Emeralde Private Metal Credit Card',
  'icici-sapphiro': 'ICICI Bank Sapphiro Credit Card',
  'icici-coral': 'ICICI Coral Credit Card',
  'icici-rubyx': 'ICICI Bank Rubyx Credit Card',
  'axis-atlas': 'Axis Atlas Credit Card',
  'axis-magnus': 'Axis Magnus Credit Card',
  'flipkart-axis': 'Flipkart Axis Bank Credit Card',
  'axis-neo': 'Axis Neo Credit Card',
  'axis-rewards': 'Axis Bank Rewards Credit Card',
  'sbi-card-elite': 'SBI Card ELITE',
  'sbi-card-prime': 'SBI Card PRIME',
  'sbi-cashback': 'Cashback SBI Card',
  'sbi-simplyclick': 'SBI SimplyCLICK Credit Card',
  'kotak-white-reserve': 'Kotak White Reserve Credit Card',
  'kotak-white': 'Kotak White Signature Credit Card',
  'kotak-league-platinum': 'Kotak League Platinum Credit Card',
  'idfc-first-wealth': 'FIRST Wealth Credit Card by IDFC FIRST Bank',
  'idfc-first-select': 'FIRST Select Credit Card by IDFC FIRST Bank',
  'idfc-first-wow': 'FIRST WOW! Credit Card by IDFC FIRST Bank',
  'indusind-tiger': 'IndusInd Bank Tiger Credit Card',
  'indusind-avios': 'IndusInd Bank Avios Visa Infinite Credit Card',
  'federal-scapia': 'Federal Bank Scapia Credit Card',
  'yes-marquee': 'YES BANK Marquee Credit Card',
  'bob-eterna': 'BOBCARD Eterna',
  'bob-tiara': 'BOBCARD Tiara',
  'rbl-play': 'RBL Bank Play Credit Card',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchImg(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8', referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 3000) throw new Error('too small ' + buf.length);
  return buf;
}
// blur metric: stddev of laplacian-convolved greyscale
async function blurScore(buf) {
  const g = await sharp(buf).greyscale().convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0] }).raw().toBuffer({ resolveWithObject: true });
  let sum = 0, sum2 = 0, n = g.data.length;
  for (let i = 0; i < n; i++) { const v = g.data[i]; sum += v; sum2 += v * v; }
  const mean = sum / n;
  return Math.sqrt(sum2 / n - mean * mean);
}

const W = 640, H = 404;
async function processPb(buf) {
  let img = sharp(buf).flatten({ background: '#ffffff' });
  try { img = sharp(await img.trim({ threshold: 20 }).toBuffer()).flatten({ background: '#ffffff' }); } catch (e) { /* keep untrimmed */ }
  const inner = await img.resize({ width: W - 24, height: H - 24, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
    .composite([{ input: inner, gravity: 'centre' }])
    .sharpen({ sigma: 0.8 })
    .webp({ quality: 85 })
    .toBuffer();
}

const dataPath = 'D:/project/website/data/credit-cards.json';
const doc = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const done = [], failed = [], kept = [];
for (const card of doc.cards) {
  const catName = MAP[card.id];
  try {
    if (catName) {
      const entry = byName.get(catName);
      if (!entry) { failed.push(card.id + ':no-catalog-entry'); continue; }
      const buf = await fetchImg(entry.img);
      const out = await processPb(buf);
      const key = 'media/site/cards/v2/' + card.id + '.webp';
      await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
      card.image_url = 'https://saralhelp.com/' + key;
      card.image_source = 'paisabazaar.com ' + entry.img;
      done.push(card.id + ' ←PB ' + out.length + 'B');
    } else {
      // keep v1: measure blur, sharpen only if blurry
      const cur = await fetchImg(card.image_url + (card.image_url.includes('?') ? '&' : '?') + 'x=' + Date.now());
      const score = await blurScore(cur);
      if (score < 18) {
        const out = await sharp(cur).sharpen({ sigma: 1.2, m1: 0.5, m2: 3 }).webp({ quality: 85 }).toBuffer();
        const key = 'media/site/cards/v2/' + card.id + '.webp';
        await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
        card.image_url = 'https://saralhelp.com/' + key;
        card.image_source = (card.image_source || '') + ' (enhanced from v1)';
        kept.push(card.id + ' SHARPENED(blur=' + Math.round(score) + ') ' + out.length + 'B');
      } else {
        kept.push(card.id + ' kept-v1 (blur=' + Math.round(score) + ', crisp enough)');
      }
    }
  } catch (e) { failed.push(card.id + ':' + String(e).slice(0, 60)); }
  await sleep(400);
}
fs.writeFileSync(dataPath, JSON.stringify(doc, null, 2) + '\n');
console.log('=== PB replaced (' + done.length + ') ==='); done.forEach((x) => console.log(x));
console.log('=== kept/enhanced (' + kept.length + ') ==='); kept.forEach((x) => console.log(x));
console.log('=== failed (' + failed.length + ') ==='); failed.forEach((x) => console.log(x));
