// Lightweight RSS/Atom parsing (no dependency). Feeds are configured in agent/config/feeds.yaml.
export function decodeEntities(s) {
  return String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
function tag(block, names) {
  for (const n of names) {
    const m = block.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)<\\/${n}>`, 'i')) || block.match(new RegExp(`<${n}[^>]*\\/>`, 'i'));
    if (m) return m[1] !== undefined ? m[1] : '';
  }
  return '';
}
function attr(block, name, attrName) {
  const m = block.match(new RegExp(`<${name}[^>]*\\b${attrName}=["']([^"']+)["'][^>]*>`, 'i'));
  return m ? m[1] : '';
}
export function parseFeed(xml, source) {
  const items = [];
  const blocks = String(xml).match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  for (const b of blocks) {
    const title = decodeEntities(tag(b, ['title']));
    let link = decodeEntities(tag(b, ['link']));
    if (!link) link = attr(b, 'link', 'href');
    const summary = decodeEntities(tag(b, ['description', 'summary', 'content:encoded', 'content'])).slice(0, 1200);
    const published = decodeEntities(tag(b, ['pubDate', 'published', 'updated', 'dc:date']));
    const id = decodeEntities(tag(b, ['guid', 'id'])) || link;
    if (!title || !link) continue;
    items.push({ id, title, summary, url: link, source: source.name, group: source.group, published_at: published });
  }
  return items;
}
export function canonicalUrl(raw) {
  try {
    const u = new URL(raw);
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|igshid|mc_cid|mc_eid)/i.test(k)) u.searchParams.delete(k);
    u.hash = '';
    return u.toString();
  } catch { return ''; }
}
