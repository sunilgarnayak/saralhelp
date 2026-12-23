// Test strict flood-keying on the two white-faced cards (amazon-pay, kotak-white-reserve).
import fs from 'node:fs';
import sharp from 'sharp';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
const v1 = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/credit-cards-v2.json', 'utf8'));
const v1ById = new Map(v1.cards.map((c) => [c.id, c]));

async function strictKey(buf, min, satMax) {
  const flat = await sharp(buf).flatten({ background: '#ffffff' }).png().toBuffer();
  let trimBuf = flat;
  try { trimBuf = await sharp(flat).trim({ threshold: 8 }).png().toBuffer(); } catch (e) {}
  const { data, info } = await sharp(trimBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, n = w * h;
  const isWhite = (p) => { const i = p * 4; const r = data[i], g = data[i + 1], b = data[i + 2]; return r >= min && g >= min && b >= min && Math.max(r, g, b) - Math.min(r, g, b) <= satMax; };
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
  let opaque = 0; for (let p = 0; p < n; p++) if (data[p * 4 + 3] > 0) opaque++;
  return { data, info, opaqueFrac: opaque / n };
}

const parts = [];
for (const id of ['icici-amazon-pay', 'kotak-white-reserve']) {
  const r = await fetch(v1ById.get(id).image_url + '?x=' + Date.now(), { headers: { 'user-agent': UA } });
  const buf = Buffer.from(await r.arrayBuffer());
  for (const [min, sat] of [[252, 8], [248, 10]]) {
    try {
      const keyed = await strictKey(buf, min, sat);
      console.log(id, 'min=' + min, 'op=' + Math.round(keyed.opaqueFrac * 100) + '%', keyed.info.width + 'x' + keyed.info.height);
      if (keyed.opaqueFrac > 0.25) {
        const inner = await sharp(keyed.data, { raw: { width: keyed.info.width, height: keyed.info.height, channels: 4 } })
          .resize({ width: 320, height: 202, fit: 'inside' }).png().toBuffer();
        parts.push(await sharp({ create: { width: 330, height: 240, channels: 4, background: '#0a1017' } })
          .composite([{ input: inner, left: 5, top: 5 }]).png().toBuffer());
        break;
      }
    } catch (e) { console.log(id, 'ERR', String(e).slice(0, 50)); }
  }
}
const cols = 2, comps = parts.map((p, i) => ({ input: p, left: (i % cols) * 336 + 3, top: Math.floor(i / cols) * 246 + 3 }));
await sharp({ create: { width: cols * 336, height: Math.ceil(parts.length / cols) * 246, channels: 3, background: '#141414' } })
  .composite(comps).png().toFile('C:/Users/sunil/AppData/Local/Temp/opencode/white-key-test.png');
console.log('parts', parts.length);
