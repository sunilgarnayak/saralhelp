// Contact sheet of the 14 PB cards + 10 enhanced cards from live R2 v2 keys.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const ids = ['icici-emeralde-private-metal', 'icici-sapphiro', 'icici-coral', 'icici-rubyx', 'flipkart-axis', 'kotak-white', 'kotak-league-platinum', 'idfc-first-wealth', 'idfc-first-select', 'idfc-first-wow', 'indusind-avios', 'bob-eterna', 'uco-sbi-card-elite', 'rbl-play', 'hdfc-infinia-metal', 'hdfc-swiggy', 'axis-neo', 'axis-rewards', 'sbi-card-prime', 'sbi-cashback', 'federal-scapia', 'yes-marquee', 'union-rupay-select', 'indian-bank-rupay-select', 'central-bank-sbi-prime', 'bom-sbi-card-prime', 'bajaj-finserv-rbl-supercard', 'bajaj-finserv-dbs-supercard'];
const parts = [];
for (const id of ids) {
  const r = await fetch('https://saralhelp.com/media/site/cards/v2/' + id + '.webp', { headers: { 'user-agent': UA } });
  if (!r.ok) { console.log('MISS', id); continue; }
  const b = Buffer.from(await r.arrayBuffer());
  parts.push({ id, buf: await sharp(b).resize({ width: 300 }).png().toBuffer() });
}
const cols = 4, W = 316, H = 224, rows = Math.ceil(parts.length / cols);
const comps = parts.map((p, i) => ({ input: p.buf, left: (i % cols) * W + 8, top: Math.floor(i / cols) * H + 8 }));
await sharp({ create: { width: cols * W, height: rows * H, channels: 3, background: '#1a1a1a' } }).composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/card-sheet2.png');
console.log('sheet done,', parts.length, 'cards');
