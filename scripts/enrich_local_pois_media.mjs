#!/usr/bin/env node
/**
 * Pictures + short descriptions for the local POI dataset (data/local-pois/{state}.json):
 *   1. Real brand logos for bank / fuel / telecom / postal / school-chain items (Wikimedia Commons files,
 *      marked logo:true so cards render them contained, never cropped as photos).
 *   2. A factual one-line description for every item that has no summary, composed only from its own real
 *      subtype, address, operator and opening hours (nothing invented).
 *   3. Optional --wikimatch: match distinctive POI names to English Wikipedia articles (coordinates must agree
 *      within 1.2 km, or exact title for unique names) and copy the article thumbnail + first extract into
 *      items missing a picture or description.
 *
 * Run: node scripts/enrich_local_pois_media.mjs [--states=odisha,bihar] [--no-wiki] [--only=brands|summaries|wiki]
 */
import fs from 'node:fs';

const DIR = 'data/local-pois';
const UA = { 'User-Agent': 'SaralHelpLocalDirectory/1.0 (https://saralhelp.com/local/)' };
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] == null ? true : m[2]] : [a, true]; }));
const onlyStates = args.states ? String(args.states).split(',').map(s => s.trim().toLowerCase()) : null;
const onlyMode = args.only ? String(args.only) : '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Real brand logos (Wikimedia Commons file names, all verified to return an image via Special:FilePath). */
const fileUrl = (f) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f) + '?width=220';
const BRANDS = [
  ['State Bank of India', /\bstate bank of india\b|\bsbi\b/i, 'State Bank of India.svg'],
  ['Punjab National Bank', /\bpunjab national bank\b|\bpnp\b/i, 'Punjab National Bank.svg'],
  ['Canara Bank', /\bcanara bank\b/i, 'Canara Bank Logo.svg'],
  ['Union Bank of India', /\bunion bank of india\b/i, 'Union Bank of India Logo.svg'],
  ['UCO Bank', /\buco bank\b/i, 'UCO Bank.jpg'],
  ['Indian Overseas Bank', /\bindian overseas bank\b/i, 'Indian Overseas Bank Logo.svg'],
  ['Axis Bank', /\baxis bank\b/i, 'AXISBank Logo.svg'],
  ['HDFC Bank', /\bhdfc bank\b/i, 'HDFC-Bank-Logo.svg'],
  ['ICICI Bank', /\bicici bank\b/i, 'ICICI Bank Logo.svg'],
  ['IndusInd Bank', /\bindusind bank\b/i, 'IndusInd Bank SVG Logo.svg'],
  ['Federal Bank', /\bfederal bank\b/i, 'Federal bank.logo.svg'],
  ['Bandhan Bank', /\bbandhan bank\b/i, 'Bandhan Bank Svg Logo.svg'],
  ['Bank of Maharashtra', /\bbank of maharashtra\b/i, 'Bank of Maharashtra logo.svg'],
  ['Bank of India', /\bbank of india\b(?!.*central|.*overseas|.*baroda|.*maharashtra|.*union)/i, 'Bank of India.png'],
  ['Indian Oil', /\bindian oil\b/i, 'Indian Oil Logo.svg'],
  ['Hindustan Petroleum', /\bhindustan petroleum\b|\bhpcl\b/i, 'Hindustan Petroleum logo.svg'],
  ['Bharat Petroleum', /\bbharat petroleum\b|\bbpcl\b/i, 'Bharat Petroleum logo.svg'],
  ['Nayara Energy', /\bnayara\b/i, 'Logo Nayara Energy.jpg'],
  ['BSNL', /\bbsnl\b|bharat sanchar/i, 'BSNL logo with slogan.svg'],
  ['Airtel', /\bairtel\b/i, 'Bharti Airtel logo.svg'],
  ['Vodafone Idea', /\bvodafone\b|\bvi idea\b/i, 'Vodafone Idea logo.png'],
  ['Jio', /\bjio\b/i, 'Reliance Jio Logo.svg'],
  ['NTPC', /\bntpc\b/i, 'National Thermal Power logo.svg'],
  ['India Post', /\bindia post\b/i, 'India-post-logo.jpg'],
  ['Kendriya Vidyalaya', /\bkendriya vidyalaya\b/i, 'Kendriya Vidyalaya Family Logo.png'],
].map(([name, re, file]) => ({ name, re, url: fileUrl(file) }));

function cleanAddress(a) {
  a = String(a || '').replace(/\s+/g, ' ').trim();
  if (!a) return '';
  return a.replace(/,\s*$/, '');
}
function cap(s) { s = String(s || ''); return s ? s[0].toUpperCase() + s.slice(1) : ''; }
function defaultSubType(mapCategory) {
  return ({ hospital: 'Hospital', school: 'School', government: 'Government office', police: 'Police station', post_office: 'Post office', courthouse: 'Court', bank: 'Bank', utility: 'Utility office', fire: 'Fire station', tourism: 'Tourist attraction' })[mapCategory] || 'Place';
}
function composeSummary(stateName, x) {
  const sub = String(x.subType || defaultSubType(x.mapCategory)).trim();
  const loc = cleanAddress(x.address) || stateName;
  let s = cap(sub) + ' in ' + loc + '.';
  if (x.operator && x.operator.toLowerCase() !== String(x.name).toLowerCase() && !new RegExp('\\b' + x.operator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(s)) s += ' Operated by ' + x.operator + '.';
  if (x.hours) s += ' Open ' + x.hours + '.';
  if (s.length > 190) s = s.slice(0, 187).replace(/\s+\S*$/, '') + '…';
  return s;
}

/* ---------------- Wikipedia name matching ---------------- */
const GENERIC = /^(post office|sub post office|branch post office|head post office|police station|bus stand|bus stop|bus station|primary school|high school|higher secondary school|govt\.? high school|government high school|state bank of india|hdfc bank|icici bank|axis bank|punjab national bank|bank of baroda|canara bank|union bank of india|indian oil|bharat petroleum|hindustan petroleum|bsnl|atm|parking|park|temple|mosque|church|shiva temple|hanuman temple|durga temple|sai temple|public school|central school|kendriya vidyalaya|sub post office|branch post office|head post office|municipal office|government office|collectorate|tehsil office|tahsil office|railway station|railway halt|petrol pump|fuel station|water tank|community hall|town hall|market|bus depot)$/i;
function norm(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
function cleanName(n) { return String(n || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/[.,]/g, '').replace(/\s+/g, ' ').trim(); }
function tokens(s) { return norm(s).split(' ').filter(t => t.length >= 4 && !/^(the|and|for|with|near|from|sri|shri|shree|smt|govt|government|new|old|india|indian)$/.test(t)); }
function sim(a, b) { const A = tokens(a), B = tokens(b); if (!A.length || !B.length) return 0; const hit = A.filter(x => B.includes(x)).length; return hit / Math.min(A.length, B.length); }
function hav(a, b, c, d) { const R = 6371, p = Math.PI / 180, x = (c - a) * p, y = (d - b) * p; const q = Math.sin(x / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(q))); }
function eligibleForWiki(x) {
  if (x.imageUrl && x.summary) return false;
  if (/^Statewide/i.test(x.address || '')) return false;
  const nm = String(x.name || '').trim(); if (nm.length < 5) return false;
  if (GENERIC.test(cleanName(nm))) return false;
  if (BRANDS.some(b => b.re.test(nm))) return false;
  if (x.tabGroup === 'tourism') return true;
  if (x.tabGroup === 'schools') return /^(University|College)$/i.test(x.subType || '') || /college|university|institute|polytechnic/i.test(nm);
  if (x.tabGroup === 'hospitals') return /^(Hospital|Health centre|Medical college|Hospital ·)/i.test(x.subType || '') && !/clinic|pharmacy|doctor/i.test(x.subType || '');
  if (x.tabGroup === 'government') return !/^(Post office|Head post office|Sub post office|Branch post office)$/i.test(x.subType || '');
  return false;
}
async function wikiFetch(url) {
  for (let a = 0; a < 5; a++) {
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), 25000);
    try {
      const r = await fetch(url, { headers: UA, signal: c.signal }); clearTimeout(tm);
      if (r.status === 429) { await sleep(2500 * (a + 1)); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j && j.error) { if (j.error.code === 'ratelimited' || j.error.code === 'maxlag') { await sleep(2500 * (a + 1)); continue; } throw new Error(j.error.code); }
      return j;
    } catch (e) { clearTimeout(tm); await sleep(1000 * (a + 1)); }
  }
  return null;
}
async function wikiMatchState(state) {
  const items = state.items;
  let cands = items.filter(eligibleForWiki);
  // keep the request volume bounded for big states: tourism + notable institutions first
  if (cands.length > 4500) cands = cands.slice().sort((a, b) => { const w = (x) => x.tabGroup === 'tourism' ? 0 : x.tabGroup === 'schools' ? 1 : 2; return w(a) - w(b); }).slice(0, 4500);
  if (!cands.length) return { cands: 0, titles: 0, images: 0, summaries: 0 };
  const titleSet = new Map();
  for (const x of cands) {
    for (const v of new Set([String(x.name).trim(), cleanName(x.name)])) {
      if (!v || v.length < 4 || /^(list of|disambiguation)/i.test(v)) continue;
      if (!titleSet.has(v)) titleSet.set(v, []);
      titleSet.get(v).push(x);
    }
  }
  const titles = [...titleSet.keys()];
  const pages = [];
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    const u = 'https://en.wikipedia.org/w/api.php?action=query&titles=' + encodeURIComponent(batch.join('|')) + '&redirects=1&prop=coordinates|pageimages|extracts|info&inprop=url&piprop=thumbnail&pithumbsize=400&exintro=1&explaintext=1&exchars=320&colimit=max&format=json&origin=*';
    const d = await wikiFetch(u);
    if (!d) continue;
    for (const p of Object.values((d.query && d.query.pages) || {})) if (p.missing == null) pages.push(p);
    await sleep(70);
  }
  let images = 0, summaries = 0;
  const normTitles = new Map();
  for (const t of titles) normTitles.set(norm(t), t);
  for (const p of pages) {
    const title = String(p.title || '');
    if (/^(list of|disambiguation)/i.test(title)) continue;
    let list = titleSet.get(title) || titleSet.get(normTitles.get(norm(title)) || '');
    if (!list) { for (const [t, l] of titleSet) if (norm(t) === norm(title)) { list = l; break; } }
    if (!list) continue;
    const pc = p.coordinates && p.coordinates[0];
    const ex = String(p.extract || '').replace(/\s+/g, ' ').trim();
    const img = (p.thumbnail && p.thumbnail.source) || '';
    for (const x of list) {
      let ok = false;
      if (pc) {
        const d = hav(x.lat, x.lon, +pc.lat, +pc.lon);
        if (d <= 1.2 && (norm(x.name) === norm(title) || sim(x.name, title) >= 0.5)) ok = true;
      } else if (norm(x.name) === norm(title) && cleanName(x.name).length >= 8) ok = true;
      if (!ok) continue;
      let used = false;
      if (!x.imageUrl && img) {
        x.imageUrl = img; x.logo = false; x.imageCredit = 'Photo via Wikipedia';
        if (!/Wikipedia/.test(x.source || '')) x.source = (x.source || 'Local dataset') + ' + Wikipedia';
        images++; used = true;
      }
      if ((!x.summary || x.summaryAuto) && ex) {
        x.summary = ex.length > 225 ? ex.slice(0, 222).replace(/\s+\S*$/, '') + '…' : ex;
        delete x.summaryAuto;
        summaries++; used = true;
      }
      if (used && !x.website && p.fullurl) x.website = p.fullurl;
    }
  }
  return { cands: cands.length, titles: titles.length, images, summaries };
}

async function main() {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.json') && f !== 'index.json' && (!onlyStates || onlyStates.includes(f.replace(/\.json$/, ''))));
  let totBrands = 0, totSumm = 0;
  const states = [];
  for (const file of files) {
    const p = `${DIR}/${file}`;
    const state = JSON.parse(fs.readFileSync(p, 'utf8'));
    // 1. brand logos
    if (!onlyMode || onlyMode === 'brands') {
      for (const x of state.items) {
        if (x.imageUrl) continue;
        const hay = String(x.name || '') + ' ' + String(x.operator || '');
        const b = BRANDS.find(b => b.re.test(hay));
        if (!b) continue;
        // avoid wrong matches for unrelated places whose name merely includes a brand word
        if (x.tabGroup === 'tourism') continue;
        x.imageUrl = b.url; x.logo = true; x.imageCredit = 'Logo via Wikimedia Commons';
        totBrands++;
      }
    }
    // 2. wikipedia page matching (real extracts win over the factual fallback line)
    let wm = null;
    if (!onlyMode || onlyMode === 'wiki') {
      if (!args['no-wiki']) wm = await wikiMatchState(state);
    }
    // 3. factual short descriptions for items still without a summary
    if (!onlyMode || onlyMode === 'summaries') {
      for (const x of state.items) {
        if (x.summary && x.summary === composeSummary(state.state || state.slug, x)) x.summaryAuto = true;
        if (x.summary) continue;
        x.summary = composeSummary(state.state || state.slug, x);
        x.summaryAuto = true;
        totSumm++;
      }
    }
    state.generatedAt = new Date().toISOString();
    if (wm) console.log(`[media ${state.slug}] wiki candid ${wm.cands} titles ${wm.titles} -> +${wm.images} images, +${wm.summaries} summaries`);
    fs.writeFileSync(p, JSON.stringify(state));
    states.push({ state: state.state, slug: state.slug, total: state.total, counts: state.counts, generatedAt: state.generatedAt });
  }
  console.log(`[media] brand logos +${totBrands}, fallback summaries +${totSumm}, states ${files.length}`);
  if (!onlyStates && (!onlyMode || onlyMode === 'brands' || onlyMode === 'summaries')) {
    // rebuild index reflecting latest generatedAt values
    const full = fs.readdirSync(DIR).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => { const j = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')); return { state: j.state, slug: j.slug, total: j.total, counts: j.counts, generatedAt: j.generatedAt }; }).sort((a, b) => a.slug.localeCompare(b.slug));
    fs.writeFileSync(`${DIR}/index.json`, JSON.stringify({ generatedAt: new Date().toISOString(), states: full }));
    console.log('[media] index rebuilt', full.length);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
