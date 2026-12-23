// Contact sheet of all v3 transparent-keyed card art from live R2, on the aurora band colour.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const parts = [];
for (const card of doc.cards) {
  if (!card.image_url) continue;
  const r = await fetch(card.image_url + '?x=' + Date.now(), { headers: { 'user-agent': UA } });
  if (!r.ok) { console.log('MISS', card.id); continue; }
  const b = Buffer.from(await r.arrayBuffer());
  parts.push({ id: card.id, buf: await sharp(b).resize({ width: 236 }).png().toBuffer() });
}
const cols = 5, W = 248, H = 184, rows = Math.ceil(parts.length / cols);
const comps = parts.map((p, i) => ({ input: p.buf, left: (i % cols) * W + 6, top: Math.floor(i / cols) * H + 6 }));
await sharp({ create: { width: cols * W, height: rows * H, channels: 3, background: '#0a1017' } })
  .composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/card-sheet-v3.png');
console.log('sheet done,', parts.length, 'cards');
