// cards v3: transparent-keyed card art. trim -> flood-fill near-white from borders to alpha 0
// (+2 dilation passes) -> cover/contain fill 640x404 -> sharpen -> webp. Fallback to white-slab
// fill when flood-fill eats a light card (opaque fraction < 22%).
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
const cat = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/pb-master-catalog.json', 'utf8'));
const byName = new Map(cat.map((c) => [c.name.trim(), c]));
const v1 = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/credit-cards-v2.json', 'utf8'));
const v1ById = new Map(v1.cards.map((c) => [c.id, c]));

// 13 cards whose shipped art is a paisabazaar original
const PB = {
  'icici-emeralde-private-metal': 'ICICI Emeralde Private Metal Credit Card',
  'icici-sapphiro': 'ICICI Bank Sapphiro Credit Card',
  'icici-coral': 'ICICI Coral Credit Card',
  'icici-rubyx': 'ICICI Bank Rubyx Credit Card',
  'flipkart-axis': 'Flipkart Axis Bank Credit Card',
  'kotak-white': 'Kotak White Signature Credit Card',
  'kotak-league-platinum': 'Kotak League Platinum Credit Card',
  'idfc-first-wealth': 'FIRST Wealth Credit Card by IDFC FIRST Bank',
  'idfc-first-select': 'FIRST Select Credit Card by IDFC FIRST Bank',
  'idfc-first-wow': 'FIRST WOW! Credit Card by IDFC FIRST Bank',
  'indusind-avios': 'IndusInd Bank Avios Visa Infinite Credit Card',
  'bob-eterna': 'BOBCARD Eterna',
  'rbl-play': 'RBL Bank Play Credit Card',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 640, H = 404;

async function fetchImg(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8', referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 3000) throw new Error('too small ' + buf.length);
  return buf;
}

async function trimmedFlat(buf) {
  const flat = await sharp(buf).flatten({ background: '#ffffff' }).png().toBuffer();
  try { return await sharp(flat).trim({ threshold: 20 }).png().toBuffer(); } catch (e) { return flat; }
}

// flood-fill near-white connected to the border -> alpha 0, then 2 dilation passes.
async function keyWhite(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, n = w * h;
  const isWhite = (p) => { const i = p * 4; const r = data[i], g = data[i + 1], b = data[i + 2]; return r >= 240 && g >= 240 && b >= 240 && Math.max(r, g, b) - Math.min(r, g, b) <= 10; };
  const seen = new Uint8Array(n);
  const stack = [];
  for (let x = 0; x < w; x++) { for (const p of [x, (h - 1) * w + x]) if (!seen[p] && isWhite(p)) { seen[p] = 1; stack.push(p); } }
  for (let y = 0; y < h; y++) { for (const p of [y * w, y * w + w - 1]) if (!seen[p] && isWhite(p)) { seen[p] = 1; stack.push(p); } }
  while (stack.length) {
    const p = stack.pop();
    data[p * 4 + 3] = 0;
    const x = p % w, y = (p / w) | 0;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = ny * w + nx;
      if (!seen[q] && isWhite(q)) { seen[q] = 1; stack.push(q); }
    }
  }
  // dilation: near-white pixels adjacent to transparent ones go too (softens the halo)
  for (let pass = 0; pass < 2; pass++) {
    const kill = [];
    for (let p = 0; p < n; p++) {
      if (data[p * 4 + 3] === 0) continue;
      const i = p * 4, r = data[i], g = data[i + 1], b = data[i + 2];
      if (!(r >= 228 && g >= 228 && b >= 228 && Math.max(r, g, b) - Math.min(r, g, b) <= 16)) continue;
      const x = p % w, y = (p / w) | 0;
      let adj = 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { adj++; continue; }
        if (data[(ny * w + nx) * 4 + 3] === 0) adj++;
      }
      if (adj >= 2) kill.push(p);
    }
    for (const p of kill) data[p * 4 + 3] = 0;
    if (!kill.length) break;
  }
  let opaque = 0;
  for (let p = 0; p < n; p++) if (data[p * 4 + 3] > 0) opaque++;
  return { data, info, opaqueFrac: opaque / n };
}

async function fillFrame(rgbaRaw, mode) {
  const base = sharp(rgbaRaw.data, { raw: { width: rgbaRaw.info.width, height: rgbaRaw.info.height, channels: 4 } });
  if (mode === 'cover') {
    return base.resize(W, H, { fit: 'cover' }).sharpen({ sigma: 0.8 }).webp({ quality: 85, alphaQuality: 80 }).toBuffer();
  }
  const inner = await base.resize({ width: W, height: H, fit: 'inside', withoutEnlargement: false }).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: inner, gravity: 'centre' }])
    .sharpen({ sigma: 0.8 }).webp({ quality: 85, alphaQuality: 80 }).toBuffer();
}

const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const done = [], failed = [];
for (const card of doc.cards) {
  if (card.id === 'bajaj-finserv-rbl-supercard') { console.log(card.id, 'skipped (CSS art)'); continue; }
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
      srcLabel = (old.image_source || 'v1') + ' (transparent-keyed 2026-12-23)';
    }
    const trimBuf = await trimmedFlat(src);
    const keyed = await keyWhite(trimBuf);
    const ar = keyed.info.width / keyed.info.height;
    let mode = ar >= 1.5 ? 'cover' : 'contain';
    let out;
    let usedFallback = false;
    if (keyed.opaqueFrac < 0.22) {
      // flood fill ate a light card: ship the white-slab version instead
      usedFallback = true;
      const m = await sharp(trimBuf).metadata();
      const arT = m.width / m.height;
      if (arT >= 1.5) out = await sharp(trimBuf).resize(W, H, { fit: 'cover' }).sharpen({ sigma: 0.8 }).webp({ quality: 85 }).toBuffer();
      else {
        const inner = await sharp(trimBuf).resize({ width: W, height: H, fit: 'inside', withoutEnlargement: false }).png().toBuffer();
        out = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
          .composite([{ input: inner, gravity: 'centre' }]).sharpen({ sigma: 0.8 }).webp({ quality: 85 }).toBuffer();
      }
    } else {
      out = await fillFrame(keyed, mode);
    }
    const key = 'media/site/cards/v3/' + card.id + '.webp';
    await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
    card.image_url = 'https://saralhelp.com/' + key;
    card.image_source = srcLabel;
    done.push(card.id.padEnd(30) + (usedFallback ? 'FALLBACK-white ' : 'float ') + mode.padEnd(7) + ' ar=' + ar.toFixed(2) + ' op=' + Math.round(keyed.opaqueFrac * 100) + '% ' + out.length + 'B');
  } catch (e) { failed.push(card.id + ':' + String(e).slice(0, 70)); }
  await sleep(350);
}
fs.writeFileSync('D:/project/website/data/credit-cards.json', JSON.stringify(doc, null, 2) + '\n');
console.log('=== processed ' + done.length + ' ==='); done.forEach((x) => console.log(x));
console.log('=== failed ' + failed.length + ' ==='); failed.forEach((x) => console.log(x));
