// Free-licence photo collection via Wikimedia Commons (no API key).
// Licence-filtered, credited, landscape only. Used as the primary hero source
// since the FLUX endpoint began returning CONTENT_FILTERED placeholders (Dec 2026).
const UA = () => process.env.COMMONS_USER_AGENT || 'SaralHelpBot/1.0 (+https://saralhelp.com/about)';
const LICENCE_OK = /^(CC0|CC BY(?:\s|$)|CC BY-SA|Public domain|GFDL|GODL)/i;
const stripHtml = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export async function searchCommonsImage({ query, limit = 8, fetchImpl = fetch } = {}) {
  const q = String(query || '').trim();
  if (!q) return null;
  // Commons search is AND-based: long article-derived queries often match nothing.
  // Degrade gracefully: full query -> first 4 words -> first 2 words.
  const words = q.split(/\s+/);
  const variants = [...new Set([q, words.slice(0, 4).join(' '), words.slice(0, 2).join(' ')])].filter(Boolean);
  for (const variant of variants) {
    const found = await searchCommonsOnce({ query: variant, limit, fetchImpl });
    if (found) return found;
  }
  return null;
}

async function searchCommonsOnce({ query, limit = 8, fetchImpl = fetch } = {}) {
  const q = String(query || '').trim();
  if (!q) return null;
  const params = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search',
    gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: String(limit),
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280',
  });
  let res;
  try {
    res = await fetchImpl(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { 'user-agent': UA(), accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  } catch { return null; }
  if (!res.ok) return null;
  let json;
  try { json = await res.json(); } catch { return null; }
  const pages = Object.values(json?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
  for (const page of pages) {
    const ii = page.imageinfo?.[0];
    if (!ii) continue;
    const licence = ii.extmetadata?.LicenseShortName?.value || '';
    if (!LICENCE_OK.test(licence)) continue;
    if (!/^image\/(jpeg|png)$/i.test(ii.mime || '')) continue;
    // Any image >= 1200 wide can be cover-cropped to the 1280x720 hero canvas; portrait shots included.
    if (!(ii.width >= 1200)) continue;
    const url = ii.thumburl || ii.url;
    if (!url) continue;
    try {
      const imgRes = await fetchImpl(url, { headers: { 'user-agent': UA() }, signal: AbortSignal.timeout(60000) });
      if (!imgRes.ok) continue;
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      if (buffer.length < 20000) continue;
      const artist = stripHtml(ii.extmetadata?.Artist?.value || 'Wikimedia Commons contributors').slice(0, 60);
      return {
        buffer,
        title: String(page.title || '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '),
        licence,
        credit: `Photo: ${artist} / Wikimedia Commons (${licence})`,
        sourceUrl: ii.descriptionurl || '',
        width: ii.width, height: ii.height,
      };
    } catch { continue; }
  }
  return null;
}
