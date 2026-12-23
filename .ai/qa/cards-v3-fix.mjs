// Reprocess the 25 cards whose flood-fill float failed: PHOTO = trim -> cover-fill 640x404
// (full-bleed photo, no white margins); SLAB = trim -> contain on white (white-faced cards).
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const cat = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/pb-master-catalog.json', 'utf8'));
const byName = new Map(cat.map((c) => [c.name.trim(), c]));
const v1 = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/credit-cards-v2.json', 'utf8'));
const v1ById = new Map(v1.cards.map((c) => [c.id, c]));

const PB = {
  'rbl-play': 'RBL Bank Play Credit Card',
  'kotak-white': 'Kotak White Signature Credit Card',
};
const PHOTO = new Set(['hdfc-diners-black-metal', 'hdfc-regalia-gold', 'hdfc-tata-neu-infinity', 'hdfc-swiggy',
  'axis-magnus', 'axis-neo', 'axis-rewards', 'sbi-card-elite', 'sbi-cashback', 'sbi-simplyclick',
  'idfc-first-wow', 'indusind-tiger', 'federal-scapia', 'yes-marquee', 'pnb-platinum', 'bob-tiara',
  'canara-visa-signature', 'indian-bank-rupay-select', 'psb-sbi-card-elite', 'federal-celesta',
  'kvb-eternis', 'karnataka-sbi-prime', 'bajaj-finserv-dbs-supercard']);
const SLAB = new Set(['icici-amazon-pay', 'kotak-white-reserve']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 640, H = 404;

async function fetchImg(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 3000) throw new Error('too small');
  return buf;
}
async function trimmedFlat(buf) {
  const flat = await sharp(buf).flatten({ background: '#ffffff' }).png().toBuffer();
  try { return await sharp(flat).trim({ threshold: 20 }).png().toBuffer(); } catch (e) { return flat; }
}

const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const done = [], failed = [];
for (const card of doc.cards) {
  if (!PHOTO.has(card.id) && !SLAB.has(card.id)) continue;
  try {
    let src, srcLabel;
    if (PB[card.id]) {
      const entry = byName.get(PB[card.id]);
      if (!entry) throw new Error('no catalog entry');
      src = await fetchImg(entry.img);
      srcLabel = 'paisabazaar.com ' + entry.img;
    } else {
      const old = v1ById.get(card.id);
      if (!old) throw new Error('no v1 snapshot');
      src = await fetchImg(old.image_url + '?x=' + Date.now());
      srcLabel = (old.image_source || 'v1') + (SLAB.has(card.id) ? ' (white-slab 2026-12-23)' : ' (frame-filled 2026-12-23)');
    }
    const trimBuf = await trimmedFlat(src);
    const m = await sharp(trimBuf).metadata();
    let out;
    if (SLAB.has(card.id)) {
      const inner = await sharp(trimBuf).resize({ width: W, height: H, fit: 'inside', withoutEnlargement: false }).png().toBuffer();
      out = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
        .composite([{ input: inner, gravity: 'centre' }]).sharpen({ sigma: 0.8 }).webp({ quality: 85 }).toBuffer();
    } else {
      out = await sharp(trimBuf).resize(W, H, { fit: 'cover' }).sharpen({ sigma: 0.8 }).webp({ quality: 85 }).toBuffer();
    }
    const key = 'media/site/cards/v3/' + card.id + '.webp';
    await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
    card.image_source = srcLabel;
    done.push(card.id.padEnd(30) + (SLAB.has(card.id) ? 'SLAB  ' : 'PHOTO ') + m.width + 'x' + m.height + ' ' + out.length + 'B');
  } catch (e) { failed.push(card.id + ':' + String(e).slice(0, 70)); }
  await sleep(350);
}
fs.writeFileSync('D:/project/website/data/credit-cards.json', JSON.stringify(doc, null, 2) + '\\n');
console.log('=== reprocessed ' + done.length + ' ==='); done.forEach((x) => console.log(x));
console.log('=== failed ' + failed.length + ' ==='); failed.forEach((x) => console.log(x));
