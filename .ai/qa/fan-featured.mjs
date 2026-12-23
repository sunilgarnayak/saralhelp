// List the featured cards (fan rotation) + probe issuer sites for clean renders.
import fs from 'node:fs';
const doc = JSON.parse(fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8'));
const feat = doc.cards.filter((c) => c.featured);
console.log('featured:', feat.length);
feat.forEach((c) => console.log(' ', c.id.padEnd(32), (c.image_url || 'CSS art').slice(-46)));

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
for (const url of ['https://www.goscapia.com/', 'https://scapia.finance/']) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) });
    console.log('---', url, r.status);
    if (!r.ok) continue;
    const t = await r.text();
    const m = [...t.matchAll(/https?:[^"'\s)<>]+\.(?:png|webp|jpe?g)/gi)].map((x) => x[0]).filter((u) => /card/i.test(u) && !/logo|icon|favicon|badge|avatar/i.test(u));
    [...new Set(m)].slice(0, 15).forEach((u) => console.log(' ', u.slice(0, 150)));
  } catch (e) { console.log(url, 'ERR', String(e).slice(0, 90)); }
}
