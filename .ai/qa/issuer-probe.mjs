// Probe issuer pages for clean card renders: scapia.cards + sbicard cashback page.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
for (const [tag, url] of [
  ['scapia', 'https://www.scapia.cards/'],
  ['scapia-card-page', 'https://www.scapia.cards/card'],
  ['sbicashback', 'https://www.sbicard.com/en/personal/credit-cards/cashback-sbi-card.html'],
]) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
    console.log('===', tag, r.status);
    if (!r.ok) continue;
    const t = await r.text();
    const m = [...t.matchAll(/(?:https?:[^"'\s)<>]+|\/[^"'\s)<>]+)\.(?:png|webp|jpe?g)/gi)].map((x) => x[0])
      .filter((u) => /card/i.test(u) && !/logo|icon|favicon|badge|avatar|discover/i.test(u));
    [...new Set(m)].slice(0, 20).forEach((u) => console.log(' ', u.slice(0, 160)));
  } catch (e) { console.log(tag, 'ERR', String(e).slice(0, 90)); }
}
