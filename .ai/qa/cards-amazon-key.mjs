// amazon-pay: strict flood-key (>=252) -> opaque-density crop to the card rect -> contain 640x404 -> upload.
import fs from 'node:fs';
import sharp from 'sharp';
import { putR2Object } from '../../agent/lib/r2.mjs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const v1 = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/credit-cards-v2.json', 'utf8'));
const old = v1.cards.find((c) => c.id === 'icici-amazon-pay');
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const card = doc.cards.find((c) => c.id === 'icici-amazon-pay');
const W = 640, H = 404;

const r = await fetch(old.image_url + '?x=' + Date.now(), { headers: { 'user-agent': UA } });
const src = Buffer.from(await r.arrayBuffer());
const flat = await sharp(src).flatten({ background: '#ffffff' }).png().toBuffer();
let trimBuf = flat;
try { trimBuf = await sharp(flat).trim({ threshold: 8 }).png().toBuffer(); } catch (e) {}
const { data, info } = await sharp(trimBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const w = info.width, h = info.height, n = w * h;
const isWhite = (p) => { const i = p * 4; return data[i] >= 252 && data[i + 1] >= 252 && data[i + 2] >= 252 && Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) <= 8; };
const seen = new Uint8Array(n); const stack = [];
for (let x = 0; x < w; x++) for (const p of [x, (h - 1) * w + x]) if (!seen[p] && isWhite(p)) { seen[p] = 1; stack.push(p); }
for (let y = 0; y < h; y++) for (const p of [y * w, y * w + w - 1]) if (!seen[p] && isWhite(p)) { seen[p] = 1; stack.push(p); }
while (stack.length) {
  const p = stack.pop(); data[p * 4 + 3] = 0;
  const x = p % w, y = (p / w) | 0;
  for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const q = ny * w + nx;
    if (!seen[q] && isWhite(q)) { seen[q] = 1; stack.push(q); }
  }
}
// bounding box of rows/cols where opaque coverage is substantial (the card, not logos/wisps)
const rowOp = new Array(h).fill(0), colOp = new Array(w).fill(0);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 0) { rowOp[y]++; colOp[x]++; }
let top = 0, bot = h - 1, left = 0, right = w - 1;
while (top < h && rowOp[top] < w * 0.3) top++;
while (bot >= 0 && rowOp[bot] < w * 0.3) bot--;
while (left < w && colOp[left] < h * 0.3) left++;
while (right >= 0 && colOp[right] < h * 0.3) right--;
console.log('card bounds', left, top, right, bot, 'of', w + 'x' + h);
const cw = right - left + 1, ch = bot - top + 1;
const cropped = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
  .extract({ left, top, width: cw, height: ch }).png().toBuffer();
const inner = await sharp(cropped).resize({ width: W, height: H, fit: 'inside', withoutEnlargement: false }).png().toBuffer();
const out = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: inner, gravity: 'centre' }]).sharpen({ sigma: 0.8 }).webp({ quality: 85, alphaQuality: 80 }).toBuffer();
const key = 'media/site/cards/v3/icici-amazon-pay.webp';
await putR2Object({ key, body: out, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
card.image_source = (old.image_source || 'v1') + ' (transparent-keyed 2026-12-23)';
fs.writeFileSync('D:/project/website/data/credit-cards.json', JSON.stringify(doc, null, 2) + '\n');
// verify render
const chk = await sharp(Buffer.from(await (await fetch('https://saralhelp.com/' + key + '?x=' + Date.now(), { headers: { 'user-agent': UA } })).arrayBuffer()))
  .resize({ width: 320 }).flatten({ background: '#0a1017' }).png().toBuffer();
await sharp({ create: { width: 330, height: 240, channels: 3, background: '#141414' } })
  .composite([{ input: chk, left: 5, top: 5 }]).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/amazon-keyed.png');
console.log('uploaded', out.length + 'B');
