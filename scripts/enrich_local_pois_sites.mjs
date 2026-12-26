#!/usr/bin/env node
/**
 * Free enrichment from each POI's own official website (no API key):
 *   - phone: a tel: link on the institution's homepage, or a phone printed next to a contact word
 *   - photo: og:image / twitter:image (stored as a normal imageUrl, credit "Official website")
 * Only categories where the website belongs to the place itself: schools & colleges, government offices,
 * public utility offices. Banks are skipped (a bank's site is corporate, not the branch). Existing values are
 * never overwritten. Every added value records its source with the item.
 *
 * Run: node scripts/enrich_local_pois_sites.mjs [--states=goa,delhi] [--per-state=250] [--concurrency=16]
 */
import fs from 'node:fs';
import dns from 'node:dns';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 SaralHelpLocalDirectory/1.0';
const DIR = 'D:/project/website/data/local-pois';
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] == null ? true : m[2]] : [a, true]; }));
const onlyStates = args.states ? String(args.states).split(',').map((s) => s.trim().toLowerCase()) : null;
const PER_STATE = Number(args['per-state'] || 250);
const CONC = Number(args.concurrency || 16);
const SKIP_HOST = /(wikipedia\.org|wikimedia\.org|facebook\.com|fb\.com|instagram\.com|twitter\.com|x\.com|youtube\.com|linkedin\.com|google\.|goo\.gl|whatsapp\.com|justdial\.com|indiamart\.com|blogspot\.|wordpress\.com|mapcarta|foursquare|tripadvisor)/i;
const CATS = new Set(['school', 'government', 'utility']);
const GOOD_HOST_EXT = /\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in|org\.in|co\.in|com|org|net|in|edu|ac\.uk|org\.uk)(:\d+)?$/i;

function normPhone(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('91') && d.length === 12) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  if (/^[6-9]\d{9}$/.test(d)) return d;
  if (/^0\d{2,4}\d{6,8}$/.test(d) || /^\d{10,11}$/.test(d)) return d;
  return '';
}
function decode(s) { return String(s || '').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' '); }
function hostOk(u) { try { const h = new URL(u).hostname.toLowerCase(); if (SKIP_HOST.test(h)) return false; return GOOD_HOST_EXT.test(h); } catch (e) { return false; } }
function fetchPage(url) {
  return new Promise((resolve) => {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 9000);
    fetch(url, { signal: c.signal, redirect: 'follow', headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-IN,en;q=0.9' } })
      .then((r) => { if (!r.ok) { clearTimeout(t); resolve(''); return; } return r.text().then((x) => { clearTimeout(t); resolve(x.length > 600000 ? x.slice(0, 600000) : x); }); })
      .catch(() => { clearTimeout(t); resolve(''); });
  });
}
function parseHtml(html, baseUrl, item) {
  const out = { phone: '', img: '' };
  if (!html) return out;
  const base = (html.match(/<base[^>]+href=["']([^"']+)["']/i) || [])[1] || baseUrl;
  function abs(u) { try { return new URL(decode(u).trim(), base).href; } catch (e) { return ''; } }
  // tel: links first
  const tels = [...html.matchAll(/href=["']tel:([^"']+)["']/gi)].map((m) => decode(m[1]));
  for (const t of tels) { const p = normPhone(t); if (p) { out.phone = p; break; } }
  if (!out.phone) {
    // a phone printed next to a contact word, in visible text only
    const txt = decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
    const re = /(?:phone|telephone|contact|call|mobile|mob|फ़ोन|फोन|संपर्क)[^0-9+]{0,40}((?:\+?91[\s-]?)?(?:0\d{2,4}[\s-]?)?[6-9]\d{9}|0\d{2,4}[\s-]\d{6,8})/i;
    const m = txt.match(re);
    if (m) { const p = normPhone(m[1]); if (p) out.phone = p; }
  }
  // og:image / twitter:image (only real content images, not generic icons)
  const og = (html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|og:image:url|twitter:image)["'][^>]+content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|og:image:url|twitter:image)["']/i) || [])[1];
  if (og) {
    const u = abs(og);
    if (/^https?:\/\//i.test(u) && !/logo|icon|favicon|sprite/i.test(u)) out.img = u;
  }
  return out;
}
async function main() {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'index.json' && (!onlyStates || onlyStates.includes(f.replace(/\.json$/, ''))));
  let totalP = 0, totalI = 0, checked = 0, fetched = 0;
  for (const file of files) {
    const p = `${DIR}/${file}`;
    const state = JSON.parse(fs.readFileSync(p, 'utf8'));
    let cands = state.items.filter((x) => CATS.has(x.category || x.mapCategory) && x.website && /^https?:\/\//i.test(x.website) && hostOk(x.website) && (!x.phone || !x.imageUrl));
    if (cands.length > PER_STATE) cands = cands.slice(0, PER_STATE);
    if (!cands.length) continue;
    let i = 0, sp = 0, si = 0; checked += cands.length;
    async function worker() {
      while (i < cands.length) {
        const x = cands[i++];
        const html = await fetchPage(x.website);
        fetched++;
        if (!html) continue;
        const r = parseHtml(html, x.website, x);
        if (r.phone && !x.phone) { x.phone = r.phone; x.phoneSource = 'Official website'; sp++; }
        if (r.img && !x.imageUrl) { x.imageUrl = r.img; x.logo = false; x.imageCredit = 'Photo via official website'; si++; }
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONC, cands.length) }, worker));
    totalP += sp; totalI += si;
    if (sp || si) fs.writeFileSync(p, JSON.stringify(state));
    console.log(`[sites ${state.slug || file}] candidates ${cands.length} -> +${sp} phones, +${si} photos`);
    await new Promise((r) => setTimeout(r, 150));
  }
  console.log(`DONE checked ${checked} websites (fetched ${fetched}) -> +${totalP} phones, +${totalI} photos`);
}
main().catch((e) => { console.error(e); process.exit(1); });
