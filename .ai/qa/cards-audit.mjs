// Audit: source dims of all PB-replaced cards; list those with trimmed card width < 360px.
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
for (const card of doc.cards) {
  if (!/paisabazaar\.com/.test(card.image_source || '')) continue;
  const url = card.image_source.replace(/^paisabazaar\.com /, '');
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(15000) });
    const b = Buffer.from(await r.arrayBuffer());
    const m = await sharp(b).metadata();
    // estimate trimmed card width: trim on a small copy
    let tw = m.width, th = m.height;
    try {
      const t = await sharp(b).flatten({ background: '#ffffff' }).trim({ threshold: 20 }).toBuffer({ resolveWithObject: true });
      tw = t.info.width; th = t.info.height;
    } catch (e) {}
    const flag = tw < 360 ? ' <<< SMALL' : '';
    console.log(card.id.padEnd(30), String(m.width + 'x' + m.height).padEnd(10), 'trim', String(tw + 'x' + th).padEnd(10), flag);
  } catch (e) { console.log(card.id, 'ERR', String(e).slice(0, 50)); }
}
