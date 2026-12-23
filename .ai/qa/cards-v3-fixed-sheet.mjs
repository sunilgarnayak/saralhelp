// Verify sheet: the 25 reprocessed v3 cards, labeled.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const ids = ['hdfc-diners-black-metal', 'hdfc-regalia-gold', 'hdfc-tata-neu-infinity', 'hdfc-swiggy', 'icici-amazon-pay',
  'axis-magnus', 'axis-neo', 'axis-rewards', 'sbi-card-elite', 'sbi-cashback', 'sbi-simplyclick', 'kotak-white-reserve',
  'idfc-first-wow', 'indusind-tiger', 'federal-scapia', 'yes-marquee', 'pnb-platinum', 'bob-tiara', 'canara-visa-signature',
  'indian-bank-rupay-select', 'psb-sbi-card-elite', 'federal-celesta', 'kvb-eternis', 'karnataka-sbi-prime', 'bajaj-finserv-dbs-supercard'];
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const byId = new Map(doc.cards.map((c) => [c.id, c]));
const parts = [];
let i = 0;
for (const id of ids) {
  const r = await fetch(byId.get(id).image_url + '?x=' + Date.now(), { headers: { 'user-agent': UA } });
  if (!r.ok) { console.log('MISS', id); continue; }
  const b = Buffer.from(await r.arrayBuffer());
  const img = await sharp(b).resize({ width: 220 }).png().toBuffer();
  const label = Buffer.from('<svg width="236" height="26"><text x="4" y="18" font-size="12" font-family="sans-serif" fill="#ffd166">' + (i + 1) + '. ' + id.slice(0, 30) + '</text></svg>');
  parts.push(await sharp({ create: { width: 236, height: 162, channels: 4, background: '#0a1017' } })
    .composite([{ input: img, left: 8, top: 2 }, { input: label, left: 0, top: 140 }]).png().toBuffer());
  i++;
}
const cols = 5, W = 242, H = 168, rows = Math.ceil(parts.length / cols);
const comps = parts.map((p, j) => ({ input: p, left: (j % cols) * W + 3, top: Math.floor(j / cols) * H + 3 }));
await sharp({ create: { width: cols * W, height: rows * H, channels: 3, background: '#141414' } })
  .composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/card-sheet-v3-fixed.png');
console.log('done', parts.length);
