// Download Scapia official card renders + eyeball.
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const urls = ['https://www.scapia.cards/home/images/rupay-card-visual.webp', 'https://www.scapia.cards/home/images/rupay-card-visual-alt.webp'];
const parts = [];
let i = 0;
for (const u of urls) {
  const r = await fetch(u, { headers: { 'user-agent': UA, referer: 'https://www.scapia.cards/' }, signal: AbortSignal.timeout(20000) });
  console.log(r.status, u);
  if (!r.ok) continue;
  const b = Buffer.from(await r.arrayBuffer());
  const md = await sharp(b).metadata();
  console.log(' ', md.width + 'x' + md.height, b.length + 'B');
  const img = await sharp(b).resize({ width: 300, height: 250, fit: 'inside' }).png().toBuffer();
  parts.push(await sharp({ create: { width: 310, height: 260, channels: 4, background: '#0a1017' } })
    .composite([{ input: img, left: 5, top: 5 }]).png().toBuffer());
}
const comps = parts.map((p, j) => ({ input: p, left: j * 316 + 3, top: 3 }));
await sharp({ create: { width: parts.length * 316 + 6, height: 266, channels: 3, background: '#141414' } })
  .composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/scapia-official.png');
console.log('done');
