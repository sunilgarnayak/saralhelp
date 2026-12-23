// Check whether CF is serving the reprocessed bytes for the overwritten v3 keys.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36';
// axis-neo re-uploaded as 24654B (flood version was 28606B)
for (const id of ['axis-neo', 'yes-marquee', 'hdfc-diners-black-metal']) {
  for (const q of ['?x=' + Date.now(), '?']) {
    const r = await fetch('https://saralhelp.com/media/site/cards/v3/' + id + '.webp' + q, { headers: { 'user-agent': UA }, cache: 'no-store' });
    const b = Buffer.from(await r.arrayBuffer());
    console.log(id, 'q=' + (q === '?' ? 'none' : 'rand'), r.status, b.length, 'cf-ray:', r.headers.get('cf-ray'), 'age:', r.headers.get('age'));
  }
}
