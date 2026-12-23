// Eyeball sheet: PB detail-page card image candidates for weak cards.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const cands = [
  'https://www.paisabazaar.com/wp-content/uploads/2024/12/Tata-Neu-Image-1.jpg',
  'https://www.paisabazaar.com/wp-content/uploads/2025/01/Swiggy-HDFC-Credit-Cards_1.jpg',
  'https://www.paisabazaar.com/wp-content/uploads/2025/01/Swiggy-HDFC-Credit-Cards_2.jpg',
  'https://www.paisabazaar.com/wp-content/uploads/2025/02/Scapia-Federal-Card_1.jpg',
  'https://www.paisabazaar.com/wp-content/uploads/2025/02/Scapia-Federal-Card_2.jpg',
];
const parts = [];
let i = 0;
for (const u of cands) {
  try {
    const r = await fetch(u, { headers: { 'user-agent': UA, referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(15000) });
    const b = Buffer.from(await r.arrayBuffer());
    const md = await sharp(b).metadata();
    const img = await sharp(b).resize({ width: 280 }).png().toBuffer();
    const label = Buffer.from('<svg width="290" height="26"><text x="4" y="18" font-size="12" font-family="sans-serif" fill="#ffd166">' + (++i) + '. ' + md.width + 'x' + md.height + ' ' + u.split('/').pop().slice(0, 34) + '</text></svg>');
    parts.push(await sharp({ create: { width: 290, height: 220, channels: 4, background: '#0a1017' } })
      .composite([{ input: img, left: 5, top: 2 }, { input: label, left: 0, top: 196 }]).png().toBuffer());
  } catch (e) { console.log('ERR', u.slice(-50), String(e).slice(0, 60)); }
}
const cols = 3, W = 296, H = 226, rows = Math.ceil(parts.length / cols);
const comps = parts.map((p, j) => ({ input: p, left: (j % cols) * W + 3, top: Math.floor(j / cols) * H + 3 }));
await sharp({ create: { width: cols * W, height: rows * H, channels: 3, background: '#141414' } })
  .composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/pb-detail-candidates.png');
console.log('parts', parts.length);
