// Download candidate renders for the 3 weak fan cards + eyeball sheet.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';

// cardexpert pages use wp uploads; probe their card pages for image URLs
const pages = [
  ['scapia-ce', 'https://cardexpert.in/federal-bank-scapia-credit-card'],
  ['cashback-ce', 'https://cardexpert.in/sbi-cashback-credit-card'],
];
const cands = [
  ['tata-ce', 'https://cardexpert.in/wp-content/uploads/2025/07/hdfc-bank-tata-neu-credit-card.jpg'],
  ['tata-ww', 'https://walletwalkmediabucket.s3.ap-south-1.amazonaws.com/in_cc_tata-neu-infinity-hdfc-bank-credit-card.webp'],
];
for (const [tag, url] of pages) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) });
    console.log('===', tag, r.status);
    if (!r.ok) continue;
    const t = await r.text();
    const m = [...t.matchAll(/https?:[^"'\s)<>]+\.(?:png|jpe?g|webp)/gi)].map((x) => x[0])
      .filter((u) => /card/i.test(u) && !/logo|icon|avatar|favicon|emoji/i.test(u));
    [...new Set(m)].slice(0, 6).forEach((u) => cands.push([tag + '-i', u]));
  } catch (e) { console.log(tag, 'ERR', String(e).slice(0, 90)); }
}
const parts = [];
let i = 0;
for (const [tag, u] of cands) {
  try {
    const r = await fetch(u, { headers: { 'user-agent': UA, referer: 'https://cardexpert.in/' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) { console.log(tag, 'HTTP', r.status); continue; }
    const b = Buffer.from(await r.arrayBuffer());
    const md = await sharp(b).metadata();
    const img = await sharp(b).resize({ width: 280, height: 200, fit: 'inside' }).png().toBuffer();
    const label = Buffer.from('<svg width="290" height="24"><text x="4" y="16" font-size="11" font-family="sans-serif" fill="#ffd166">' + (++i) + '. ' + tag + ' ' + md.width + 'x' + md.height + '</text></svg>');
    parts.push(await sharp({ create: { width: 290, height: 226, channels: 4, background: '#0a1017' } })
      .composite([{ input: img, left: 5, top: 2 }, { input: label, left: 0, top: 204 }]).png().toBuffer());
    console.log(tag, md.width + 'x' + md.height, b.length + 'B', u.slice(-70));
  } catch (e) { console.log(tag, 'ERR', String(e).slice(0, 60), u.slice(-60)); }
}
const cols = 4, W = 296, H = 232, rows = Math.ceil(parts.length / cols);
const comps = parts.map((p, j) => ({ input: p, left: (j % cols) * W + 3, top: Math.floor(j / cols) * H + 3 }));
await sharp({ create: { width: cols * W, height: rows * H, channels: 3, background: '#141414' } })
  .composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/candidate-renders.png');
console.log('parts', parts.length);
