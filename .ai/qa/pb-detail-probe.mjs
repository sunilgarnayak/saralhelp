// Probe Paisabazaar detail pages: do they carry larger card images than listing thumbs?
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
import fs from 'node:fs';
const cat = JSON.parse(fs.readFileSync('C:/Users/sunil/AppData/Local/Temp/opencode/pb-master-catalog.json', 'utf8'));
const byName = new Map(cat.map((c) => [c.name.trim(), c]));
const probes = [
  ['tata-neu', 'HDFC Bank Tata Neu Infinity Credit Card'],
  ['elite', 'SBI Card ELITE'],
  ['swiggy', 'HDFC Bank Swiggy Credit Card'],
];
for (const [tag, name] of probes) {
  const e = byName.get(name);
  if (!e) { console.log(tag, 'not in catalog'); continue; }
  console.log('=== ' + tag, 'listing img:', e.img.slice(-60));
  try {
    const r = await fetch(e.href, { headers: { 'user-agent': UA, referer: 'https://www.paisabazaar.com/' }, signal: AbortSignal.timeout(30000) });
    console.log('detail page', r.status);
    if (!r.ok) continue;
    const t = await r.text();
    const m = [...t.matchAll(/https?:[^"'\s)>]+\.(?:png|jpe?g|webp)/gi)].map((x) => x[0]).filter((u) => /card/i.test(u) && !/logo|icon|avatar/i.test(u));
    const uniq = [...new Set(m)];
    console.log('card-ish imgs:', uniq.length);
    uniq.slice(0, 10).forEach((u) => console.log(' ', u.slice(0, 160)));
  } catch (err) { console.log(tag, 'ERR', String(err).slice(0, 100)); }
}
