// Fetch PB detail pages for weak cards; list card-ish images with dimensions.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const pages = [
  ['tata-neu-infinity', 'https://www.paisabazaar.com/hdfc-bank/tata-neu-infinity-hdfc-bank-credit-card/'],
  ['swiggy', 'https://www.paisabazaar.com/hdfc-bank/swiggy-credit-card/'],
  ['scapia', 'https://www.paisabazaar.com/federal-bank/scapia-credit-card/'],
];
for (const [tag, url] of pages) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(30000) });
    console.log('===', tag, r.status);
    if (!r.ok) continue;
    const t = await r.text();
    const m = [...t.matchAll(/https?:[^"'\s)>]+\.(?:png|jpe?g|webp)/gi)].map((x) => x[0])
      .filter((u) => !/logo|icon|avatar|badge|favicon|emoji|spritemap/i.test(u));
    const uniq = [...new Set(m)];
    for (const u of uniq.slice(0, 14)) {
      try {
        const ir = await fetch(u, { headers: { 'user-agent': UA, referer: url }, signal: AbortSignal.timeout(15000) });
        if (!ir.ok) continue;
        const b = Buffer.from(await ir.arrayBuffer());
        if (b.length < 8000) continue;
        const md = await sharp(b).metadata();
        if (md.width >= 300 && md.width >= md.height * 0.8) console.log(' ', String(md.width + 'x' + md.height).padEnd(10), String(b.length).padEnd(8), u.slice(-90));
      } catch (e) {}
    }
  } catch (e) { console.log(tag, 'ERR', String(e).slice(0, 90)); }
}
