#!/usr/bin/env node
/**
 * Build the offline-first local POI dataset for every Indian state/UT:
 *   data/local-pois/{state-slug}.json  ->  uploaded to R2 media/site/data/local-pois/
 *
 * Sources (all real, attribution kept on every item):
 *   1. OpenStreetMap Overpass (bbox per state): hospitals, schools/colleges, government offices,
 *      public utilities (banks/ATMs, electricity/water/telecom offices, stations), tourist spots.
 *   2. Wikipedia category trees per state: tourist attractions, culture, festivals, universities/colleges,
 *      schools, hospitals — with coordinates, thumbnail, 1-line extract.
 *   3. Wikidata (QLever SPARQL): tourism, universities/colleges, hospitals across India with images.
 *
 * Run all:            node scripts/build_local_pois_india.mjs
 * One state:          node scripts/build_local_pois_india.mjs --states odisha
 * Rebuild finish pass: node scripts/build_local_pois_india.mjs --only=merge --states odisha
 */
import fs from 'node:fs';
import path from 'node:path';

const UA = { 'User-Agent': 'SaralHelpLocalDirectory/1.0 (https://saralhelp.com/local/)' };
const OUT_DIR = 'data/local-pois';
const RAW_DIR = OUT_DIR + '/raw';
fs.mkdirSync(RAW_DIR, { recursive: true });

// Approximate state/UT bounding boxes [south, west, north, east] + capital (for statewide festivals/culture).
const STATES = [
  ['Andhra Pradesh', 'andhra-pradesh', [12.6, 76.7, 19.9, 84.8], [16.5131, 80.5165]],
  ['Arunachal Pradesh', 'arunachal-pradesh', [26.6, 91.5, 29.5, 97.4], [27.0844, 93.6053]],
  ['Assam', 'assam', [24.1, 89.6, 28.0, 96.1], [26.1433, 91.7898]],
  ['Bihar', 'bihar', [24.2, 83.2, 27.6, 88.3], [25.5941, 85.1376]],
  ['Chhattisgarh', 'chhattisgarh', [17.7, 80.2, 24.2, 84.4], [21.2514, 81.6296]],
  ['Goa', 'goa', [14.9, 73.6, 15.9, 74.4], [15.4909, 73.8278]],
  ['Gujarat', 'gujarat', [20.0, 68.1, 24.8, 74.6], [23.2156, 72.6369]],
  ['Haryana', 'haryana', [27.6, 74.4, 31.1, 77.7], [30.7333, 76.7794]],
  ['Himachal Pradesh', 'himachal-pradesh', [30.3, 75.5, 33.3, 79.1], [31.1048, 77.1734]],
  ['Jharkhand', 'jharkhand', [21.9, 83.3, 25.4, 88.0], [23.3441, 85.3096]],
  ['Karnataka', 'karnataka', [11.5, 74.0, 18.6, 78.6], [12.9716, 77.5946]],
  ['Kerala', 'kerala', [8.2, 74.8, 12.9, 77.5], [8.5241, 76.9366]],
  ['Madhya Pradesh', 'madhya-pradesh', [21.0, 74.0, 26.9, 82.9], [23.2599, 77.4126]],
  ['Maharashtra', 'maharashtra', [15.6, 72.6, 22.1, 80.9], [19.076, 72.8777]],
  ['Manipur', 'manipur', [23.8, 93.0, 25.7, 94.8], [24.817, 93.9368]],
  ['Meghalaya', 'meghalaya', [25.0, 89.8, 26.2, 92.9], [25.5788, 91.8933]],
  ['Mizoram', 'mizoram', [21.9, 92.2, 24.6, 93.5], [23.7271, 92.7176]],
  ['Nagaland', 'nagaland', [25.2, 93.3, 27.1, 95.4], [25.6751, 94.1086]],
  ['Odisha', 'odisha', [17.7, 81.3, 22.8, 87.7], [20.2961, 85.8245]],
  ['Punjab', 'punjab', [29.5, 73.8, 32.6, 76.9], [30.7333, 76.7794]],
  ['Rajasthan', 'rajasthan', [23.0, 69.5, 30.2, 78.3], [26.9124, 75.7873]],
  ['Sikkim', 'sikkim', [27.0, 88.0, 28.2, 89.0], [27.3389, 88.6065]],
  ['Tamil Nadu', 'tamil-nadu', [8.0, 76.2, 13.6, 80.4], [13.0827, 80.2707]],
  ['Telangana', 'telangana', [15.8, 77.2, 19.9, 81.4], [17.385, 78.4867]],
  ['Tripura', 'tripura', [22.9, 91.0, 24.6, 92.4], [23.8315, 91.2868]],
  ['Uttar Pradesh', 'uttar-pradesh', [23.8, 77.0, 30.5, 84.7], [26.8467, 80.9462]],
  ['Uttarakhand', 'uttarakhand', [28.7, 77.5, 31.5, 81.1], [30.3165, 78.0322]],
  ['West Bengal', 'west-bengal', [21.5, 85.8, 27.3, 89.9], [22.5726, 88.3639]],
  ['Andaman and Nicobar Islands', 'andaman-and-nicobar-islands', [6.7, 92.2, 13.6, 94.3], [11.6234, 92.7265]],
  ['Chandigarh', 'chandigarh', [30.6, 76.6, 30.8, 76.9], [30.7333, 76.7794]],
  ['Dadra and Nagar Haveli and Daman and Diu', 'dadra-and-nagar-haveli-and-daman-and-diu', [20.0, 72.5, 20.6, 73.3], [20.3974, 72.8328]],
  ['Delhi', 'delhi', [28.4, 76.8, 28.9, 77.4], [28.6139, 77.209]],
  ['Jammu & Kashmir', 'jammu-and-kashmir', [32.3, 73.8, 37.1, 80.3], [34.0837, 74.7973]],
  ['Ladakh', 'ladakh', [32.5, 76.0, 37.1, 80.3], [34.1526, 77.5771]],
  ['Lakshadweep', 'lakshadweep', [8.0, 71.7, 12.5, 74.1], [10.5669, 72.642]],
  ['Puducherry', 'puducherry', [10.0, 79.5, 12.1, 80.0], [11.9416, 79.8083]],
].map(([name, slug, bbox, capital]) => ({ name, slug, bbox, capital }));

// name variants used by Wikidata / Wikipedia / geocoders
const NAME_ALIASES = {
  'orissa': 'odisha', 'pondicherry': 'puducherry', 'nct of delhi': 'delhi', 'new delhi': 'delhi',
  'jammu and kashmir': 'jammu-and-kashmir', 'jammu & kashmir': 'jammu-and-kashmir',
  'andaman and nicobar': 'andaman-and-nicobar-islands',
  'dadra and nagar haveli': 'dadra-and-nagar-haveli-and-daman-and-diu',
  'daman and diu': 'dadra-and-nagar-haveli-and-daman-and-diu',
  'dadra and nagar haveli and daman and diu': 'dadra-and-nagar-haveli-and-daman-and-diu',
  'telangana': 'telangana', 'uttaranchal': 'uttarakhand',
};
function stateSlugFromName(n) {
  const k = String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (NAME_ALIASES[k]) return NAME_ALIASES[k];
  const direct = STATES.find(s => s.name.toLowerCase() === k || s.slug === k.replace(/\s+/g, '-'));
  return direct ? direct.slug : '';
}
function norm(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
function titleCase(s) {
  s = String(s || '').trim(); if (!s) return '';
  if (s === s.toUpperCase()) s = s.toLowerCase();
  return s.replace(/(^|[\s\-/('])([a-z])/g, (m, a, b) => a + b.toUpperCase());
}
function slugify(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function haversineKm(a, b, c, d) {
  const R = 6371, toRad = Math.PI / 180;
  const dLat = (c - a) * toRad, dLng = (d - b) * toRad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a * toRad) * Math.cos(c * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function fetchJson(url, opts = {}, timeout = 30000, tries = 3) {
  let last;
  for (let a = 0; a < tries; a++) {
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), timeout);
    try {
      const r = await fetch(url, { ...opts, signal: c.signal });
      clearTimeout(tm);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      clearTimeout(tm); last = e;
      await sleep(1200 * (a + 1));
    }
  }
  throw last;
}

/* ------------------------------- Overpass ------------------------------- */
const MIRRORS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const mirrorCooldown = {};
async function overpass(query) {
  let lastErr = '';
  for (let t = 0; t < 12; t++) {
    const now = Date.now();
    let url = null;
    for (const m of MIRRORS) { if (!(mirrorCooldown[m] > now)) { url = m; break; } }
    if (!url) {
      const next = Math.min(...MIRRORS.map(m => mirrorCooldown[m] || 0));
      await sleep(Math.max(500, Math.min(15000, next - now + 500)));
      continue;
    }
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), 95000);
    try {
      const r = await fetch(url, {
        method: 'POST', signal: c.signal,
        headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' },
        body: 'data=' + encodeURIComponent(query),
      });
      clearTimeout(tm);
      const text = await r.text();
      if (!r.ok) {
        lastErr = 'HTTP ' + r.status;
        mirrorCooldown[url] = Date.now() + (r.status === 429 ? 30000 : 10000);
        continue;
      }
      const j = JSON.parse(text);
      return j.elements || [];
    } catch (e) {
      clearTimeout(tm); lastErr = e && e.message || String(e);
      mirrorCooldown[url] = Date.now() + 8000;
    }
  }
  throw new Error('overpass failed: ' + lastErr);
}
const OSM_CATS = {
  hospitals: { cap: 8000, parts: [
    'nwr["amenity"~"hospital|clinic|doctors|pharmacy"](BBOX);',
    'nwr["healthcare"~"hospital|clinic|centre"](BBOX);',
  ] },
  schools: { cap: 8000, parts: [
    'nwr["amenity"~"school|college|university|kindergarten"](BBOX);',
  ] },
  government: { cap: 6000, parts: [
    'nwr["office"~"government|administrative"](BBOX);',
    'nwr["amenity"~"townhall|police|courthouse|post_office"](BBOX);',
    'nwr["office"]["name"~"RTO|Regional Transport|Collectorate|Tahsildar|Tehsildar|Tahsil|Municipal Corporation|Municipal Council|Nagar Nigam|Nagar Palika|Block Development|BDO",i](BBOX);',
    'nwr["amenity"]["name"~"RTO|Regional Transport Office|Collectorate|Tahsildar|Tehsildar|Tahsil Office|Municipal Corporation|Municipal Council|Nagar Nigam|Nagar Palika|Block Development Office|BDO Office",i](BBOX);',
  ] },
  utility: { cap: 9000, parts: [
    'nwr["amenity"~"bank|atm|bus_station|railway_station|fire_station"](BBOX);',
    'nwr["office"~"utility|water_utility|energy_supplier|telecommunication|electricity|gas"](BBOX);',
    'nwr["office"]["name"~"Electricity|Electric Supply|Power House|Water Works|Water Supply|Telecom|BSNL|Gas Office",i](BBOX);',
  ] },
  tourism: { cap: 6000, parts: [
    'nwr["tourism"~"attraction|museum|viewpoint|theme_park|zoo|gallery|artwork|aquarium"](BBOX);',
    'nwr["historic"](BBOX);',
    'nwr["leisure"~"park|garden|nature_reserve"](BBOX);',
    'nwr["natural"="waterfall"](BBOX);',
  ] },
};
function classifyTags(t, fallbackTab) {
  const has = (v, list) => list.split('|').indexOf(String(v || '').toLowerCase()) > -1;
  const nm = String(t.name || t['name:en'] || '');
  if (t.amenity && has(t.amenity, 'hospital|clinic|doctors|pharmacy') || t.healthcare && has(t.healthcare, 'hospital|clinic|centre')) {
    if (fallbackTab && fallbackTab !== 'hospitals') { /* classify by tags only */ }
    let sub = 'Hospital';
    if (t.healthcare === 'clinic' || t.amenity === 'clinic') sub = 'Clinic';
    else if (t.healthcare === 'centre') sub = 'Health centre';
    else if (t.amenity === 'doctors') sub = 'Doctors';
    else if (t.amenity === 'pharmacy') sub = 'Pharmacy';
    return { mapCategory: 'hospital', tabGroup: 'hospitals', subType: sub };
  }
  if (t.amenity && has(t.amenity, 'school|college|university|kindergarten')) {
    const sm = { school: 'School', college: 'College', university: 'University', kindergarten: 'Kindergarten' };
    return { mapCategory: 'school', tabGroup: 'schools', subType: sm[t.amenity] || 'School' };
  }
  const nameSub = (re) => nm.match(re);
  if (t.amenity === 'police' || nameSub(/\bpolice\b/i)) return { mapCategory: 'police', tabGroup: 'government', subType: 'Police station' };
  if (t.amenity === 'fire_station') return { mapCategory: 'fire', tabGroup: 'utility', subType: 'Fire station' };
  if (t.amenity === 'courthouse' || nameSub(/\bcourt\b/i)) return { mapCategory: 'courthouse', tabGroup: 'government', subType: 'Court' };
  if (t.amenity === 'post_office' || nameSub(/\bpost office\b/i)) return { mapCategory: 'post_office', tabGroup: 'government', subType: 'Post office' };
  if (t.amenity === 'bank' || /^bank\b/i.test(nm)) return { mapCategory: 'bank', tabGroup: 'utility', subType: 'Bank' };
  if (t.amenity === 'atm') return { mapCategory: 'bank', tabGroup: 'utility', subType: 'ATM' };
  if (t.office === 'government' || t.office === 'administrative') {
    if (nameSub(/\bRTO\b|Regional Transport/i)) return { mapCategory: 'government', tabGroup: 'government', subType: 'RTO / Transport office' };
    if (nameSub(/Collectorate|District Collector|Collector/i)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Collector / District office' };
    if (nameSub(/Tahsildar|Tehsildar|Tahsil|Tehsil/i)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Tehsil office' };
    if (nameSub(/Municipal|Nagar Nigam|Nagar Palika/i)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Municipal office' };
    if (nameSub(/Block Development|BDO Office/i)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Block office' };
    return { mapCategory: 'government', tabGroup: 'government', subType: 'Government office' };
  }
  if (t.amenity === 'townhall') return { mapCategory: 'government', tabGroup: 'government', subType: 'Town hall' };
  if (nameSub(/\bRTO\b|Regional Transport Office/i)) return { mapCategory: 'government', tabGroup: 'government', subType: 'RTO / Transport office' };
  if (nameSub(/Collectorate|District Collector|Tahsildar|Tehsildar|Tahsil Office/i)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Collector / Tehsil office' };
  if (t.office && /^(utility|water_utility|energy_supplier|telecommunication|electricity|gas)$/i.test(t.office)) {
    const om = { utility: 'Utility office', water_utility: 'Water utility', energy_supplier: 'Energy supplier', telecommunication: 'Telecom office', electricity: 'Electricity office', gas: 'Gas office' };
    return { mapCategory: 'utility', tabGroup: 'utility', subType: om[t.office] || 'Utility office' };
  }
  if (nameSub(/Electricity Office|Electric Supply|Power House|Water Works|Water Supply|Telecom Office|BSNL|Gas Office/i)) {
    return { mapCategory: 'utility', tabGroup: 'utility', subType: 'Utility office' };
  }
  if (t.amenity && has(t.amenity, 'bus_station|railway_station|public_building')) {
    const am = { bus_station: 'Bus station', railway_station: 'Railway station', public_building: 'Public building' };
    return { mapCategory: 'utility', tabGroup: 'utility', subType: am[t.amenity] || 'Public building' };
  }
  if (t.tourism && t.tourism !== 'no') {
    const tm = { attraction: 'Tourist attraction', museum: 'Museum', viewpoint: 'Viewpoint', theme_park: 'Theme park', zoo: 'Zoo', gallery: 'Gallery', artwork: 'Artwork', aquarium: 'Aquarium', picnic_site: 'Picnic site', camp_site: 'Campsite' };
    return { mapCategory: 'tourism', tabGroup: 'tourism', subType: tm[t.tourism] || titleCase(String(t.tourism).replace(/_/g, ' ')) };
  }
  if (t.historic && t.historic !== 'no') return { mapCategory: 'tourism', tabGroup: 'tourism', subType: titleCase(String(t.historic).replace(/_/g, ' ')) || 'Historic site' };
  if (t.leisure && has(t.leisure, 'park|garden|nature_reserve')) return { mapCategory: 'tourism', tabGroup: 'tourism', subType: t.leisure === 'garden' ? 'Park / Garden' : t.leisure === 'nature_reserve' ? 'Nature reserve' : 'Park' };
  if (t.natural === 'waterfall') return { mapCategory: 'tourism', tabGroup: 'tourism', subType: 'Waterfall' };
  if (fallbackTab === 'government' && t.name) return { mapCategory: 'government', tabGroup: 'government', subType: 'Government office' };
  if (fallbackTab === 'utility' && t.name && (t.amenity === 'bank' || t.office)) return { mapCategory: 'utility', tabGroup: 'utility', subType: 'Utility office' };
  return null;
}
function osmItem(el, fallbackTab) {
  const lat = el.lat != null ? el.lat : el.center && el.center.lat;
  const lon = el.lon != null ? el.lon : el.center && el.center.lon;
  if (lat == null || lon == null) return null;
  const t = el.tags || {};
  const nm = String(t.name || t['name:en'] || '').trim();
  if (!nm) return null;
  const c = classifyTags(t, fallbackTab);
  if (!c) return null;
  const addr = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] || t['addr:neighbourhood'], t['addr:city'] || t['addr:town'] || t['addr:village'] || t['addr:district'], t['addr:state'], t['addr:postcode']].filter(Boolean).join(', ') || t['addr:full'] || '';
  return {
    id: 'osm-' + el.type + '-' + el.id, name: nm, category: c.mapCategory, mapCategory: c.mapCategory, tabGroup: c.tabGroup, subType: c.subType,
    address: addr, lat: +(+lat).toFixed(5), lon: +(+lon).toFixed(5),
    phone: t.phone || t['contact:phone'] || '', website: t.website || t['contact:website'] || '',
    hours: t.opening_hours || '', operator: t.operator || '', source: 'OpenStreetMap', imageUrl: '', summary: ''
  };
}
async function fetchOverpassState(state) {
  const rawFile = `${RAW_DIR}/${state.slug}.overpass.json`;
  let raw = fs.existsSync(rawFile) ? JSON.parse(fs.readFileSync(rawFile, 'utf8')) : {};
  const bbox = state.bbox.join(',');
  for (const [cat, def] of Object.entries(OSM_CATS)) {
    if (raw[cat] && raw[cat].length) { process.stdout.write(`[osm ${state.slug}] ${cat} cached ${raw[cat].length}\n`); continue; }
    const q = `[out:json][timeout:120];(\n` + def.parts.map(p => p.replace('BBOX', bbox)).join('\n') + `\n);out center ${def.cap};`;
    try {
      const els = await overpass(q);
      const items = els.map(e => osmItem(e, cat)).filter(Boolean);
      raw[cat] = items;
      fs.writeFileSync(rawFile, JSON.stringify(raw));
      console.log(`[osm ${state.slug}] ${cat}: ${els.length} els -> ${items.length} items`);
    } catch (e) {
      console.log(`[osm ${state.slug}] ${cat}: FAILED ${e.message}`);
    }
    await sleep(2200);
  }
  return raw;
}

/* ------------------------------- Wikipedia ------------------------------- */
const WIKI = 'https://en.wikipedia.org/w/api.php';
const WIKI_PLAN = {
  tourism: {
    maxPages: 900, cats: (s) => [
      `Tourist attractions in ${s}`, `Tourism in ${s}`, `Forts in ${s}`, `Hindu temples in ${s}`, `Waterfalls of ${s}`,
      `Museums in ${s}`, `Monuments and memorials in ${s}`, `National parks of ${s}`, `Wildlife sanctuaries of ${s}`,
      `Beaches of ${s}`, `Lakes of ${s}`, `Hill stations in ${s}`, `Forts in ${s}`, `Palaces in ${s}`,
    ],
    subType: 'Tourist attraction',
  },
  festivals: {
    maxPages: 260, cats: (s) => [`Festivals in ${s}`, `Festivals of ${s}`, `Fairs in ${s}`, `Culture of ${s}`],
    subType: 'Festival / Fair',
  },
  education: {
    maxPages: 600, cats: (s) => [`Universities and colleges in ${s}`, `Schools in ${s}`, `Medical colleges in ${s}`, `Engineering colleges in ${s}`],
    subType: 'College',
  },
  hospitals: {
    maxPages: 140, cats: (s) => [`Hospitals in ${s}`],
    subType: 'Hospital',
  },
};
async function wikiCategory(title, depth, out, seenCats, maxPages) {
  if (depth < 0 || out.size >= maxPages) return;
  const key = title.toLowerCase(); if (seenCats.has(key)) return; seenCats.add(key);
  let cont = '';
  let subs = [];
  do {
    const u = `${WIKI}?action=query&list=categorymembers&cmtitle=${encodeURIComponent('Category:' + title)}&cmtype=page|subcat&cmlimit=500&format=json&origin=*${cont ? '&cmcontinue=' + encodeURIComponent(cont) : ''}`;
    let j; try { j = await fetchJson(u, { headers: UA }, 20000, 3); } catch (e) { return; }
    const mem = (j.query && j.query.categorymembers) || [];
    for (const m of mem) {
      if (m.ns === 14) subs.push(m.title.replace(/^Category:/, ''));
      else if (m.ns === 6 || m.ns === 0) { if (out.size < maxPages) out.add(m.title); }
    }
    cont = j.continue && j.continue.cmcontinue;
  } while (cont && out.size < maxPages);
  if (depth > 0 && out.size < maxPages) {
    for (const sub of subs.slice(0, 24)) {
      if (out.size >= maxPages) break;
      if (/established in|by year|by century|by state|by language|people|alumni|images|templates|stubs|disestablish/i.test(sub)) continue;
      await wikiCategory(sub, depth - 1, out, seenCats, maxPages);
    }
  }
}
function wikiSubType(title, kind, inFestivalCats) {
  const t = String(title || '');
  if (inFestivalCats || /festival|mela|yatra|carnival|fair\b|utsav|parv\b|jayanti/i.test(t)) return 'Festival / Fair';
  if (/\bwaterfall|\bfalls\b/i.test(t)) return 'Waterfall';
  if (/\bfort\b|qila|\bgarh\b/i.test(t)) return 'Fort';
  if (/palace|\bmahal\b/i.test(t)) return 'Palace';
  if (/museum/i.test(t)) return 'Museum';
  if (/stadium|arena|sports complex/i.test(t)) return 'Stadium / Arena';
  if (/temple|mandir|devalaya|shrine|\bdham\b|jagannath|shiva|vishnu|hanuman|durga|\bkali\b|kalika|basilica|cathedral|church|mosque|masjid|dargah|gurudwara/i.test(t)) return 'Religious site';
  if (/\bpark\b|garden|zoo|sanctuary|wildlife|national park/i.test(t)) return 'Park / Wildlife';
  if (/\blake\b|\bsagar\b|reservoir|\bdam\b|beach|island/i.test(t)) return 'Lake / Beach';
  if (/monument|memorial|\btomb\b|stupa|heritage|palace|haveli/i.test(t)) return 'Monument / Heritage';
  if (/\bhill\b|peak|mountain|valley|ghat/i.test(t)) return 'Hill / Valley';
  if (kind === 'education') {
    if (/university/i.test(t)) return 'University';
    if (/college|institute/i.test(t)) return 'College';
    if (/school/i.test(t)) return 'School';
    return 'College';
  }
  if (kind === 'hospitals') return 'Hospital';
  if (kind === 'festivals') return 'Festival / Fair';
  return 'Tourist attraction';
}
async function fetchWikiState(state) {
  const rawFile = `${RAW_DIR}/${state.slug}.wiki.json`;
  if (fs.existsSync(rawFile)) { const r = JSON.parse(fs.readFileSync(rawFile, 'utf8')); if (r && r.generatedAt) { console.log(`[wiki ${state.slug}] cached ${r.items.length}`); return r; } }
  const capital = state.capital;
  const items = [], seenTitles = new Set();
  const fetched = new Map();
  async function fetchPageData(titles) {
    const need = titles.filter(t => !fetched.has(t));
    for (let i = 0; i < need.length; i += 40) {
      const batch = need.slice(i, i + 40);
      const u = `${WIKI}?action=query&titles=${encodeURIComponent(batch.join('|'))}&redirects=1&prop=coordinates|pageimages|extracts|info&inprop=url&piprop=thumbnail&pithumbsize=320&exintro=1&explaintext=1&exchars=300&colimit=max&format=json&origin=*`;
      let j; try { j = await fetchJson(u, { headers: UA }, 25000, 3); } catch (e) { continue; }
      const pages = (j.query && j.query.pages) || {};
      for (const p of Object.values(pages)) {
        if (p.missing != null) { batch.forEach(t => fetched.set(t, null)); continue; }
        const coords = p.coordinates && p.coordinates[0];
        const ex = String(p.extract || '').replace(/\s+/g, ' ').trim();
        fetched.set(p.title, {
          title: p.title,
          lat: coords ? +(+coords.lat).toFixed(5) : null, lon: coords ? +(+coords.lon).toFixed(5) : null,
          thumb: (p.thumbnail && p.thumbnail.source) || '', extract: ex.length > 235 ? ex.slice(0, 232).replace(/\s+\S*$/, '') + '…' : ex,
          url: p.fullurl || ('https://en.wikipedia.org/wiki/' + encodeURIComponent(p.title.replace(/ /g, '_'))),
          desc: p.pageprops && p.pageprops.wikibase_item || ''
        });
      }
    }
    return titles.map(t => fetched.get(t)).filter(Boolean);
  }
  for (const [kind, plan] of Object.entries(WIKI_PLAN)) {
    const out = new Set(), seenCats = new Set();
    const wn = state.slug === 'punjab' ? 'Punjab, India'
      : state.slug === 'andaman-and-nicobar-islands' ? 'the Andaman and Nicobar Islands'
      : state.slug === 'jammu-and-kashmir' ? 'Jammu and Kashmir'
      : state.name;
    for (const cat of plan.cats(wn)) {
      await wikiCategory(cat, 1, out, seenCats, plan.maxPages);
      await sleep(80);
    }
    const titlesAll = [...out];
    const pageData = await fetchPageData(titlesAll);
    let added = 0;
    for (const p of pageData) {
      if (!p.title || seenTitles.has(kind + '|' + p.title.toLowerCase())) continue;
      const isFestCat = kind === 'festivals';
      let tabGroup, mapCategory, subType;
      if (kind === 'education') { tabGroup = 'schools'; mapCategory = 'school'; }
      else if (kind === 'hospitals') { tabGroup = 'hospitals'; mapCategory = 'hospital'; }
      else { tabGroup = 'tourism'; mapCategory = 'tourism'; }
      subType = wikiSubType(p.title, kind, isFestCat);
      let lat = p.lat, lon = p.lon, address = '';
      if (lat == null || lon == null) {
        if (tabGroup === 'tourism') { lat = capital[0]; lon = capital[1]; address = 'Statewide · ' + state.name; }
        else continue; // institutions without coordinates cannot be placed reliably
      }
      // skip obvious non-place list/category noise for tourism
      if (tabGroup === 'tourism' && /^(list of|tourism in|tourism of|festivals in|festivals of|culture of)/i.test(p.title)) continue;
      seenTitles.add(kind + '|' + p.title.toLowerCase());
      items.push({
        id: 'wiki-' + slugify(p.title) + '-' + kind, name: p.title, category: mapCategory, mapCategory, tabGroup, subType,
        address, lat: +(+lat).toFixed(5), lon: +(+lon).toFixed(5),
        website: p.url, source: 'Wikipedia', imageUrl: p.thumb, summary: p.extract
      });
      added++;
    }
    console.log(`[wiki ${state.slug}] ${kind}: cats ${seenCats.size} pages ${titlesAll.length} -> added ${added}`);
    if (!added && titlesAll.length) console.log(`[wiki ${state.slug}] ${kind} debug: fetched ${pageData.length}; sample titles: ${titlesAll.slice(0, 6).join(' | ')}`);
  }
  const payload = { generatedAt: new Date().toISOString(), items };
  fs.writeFileSync(rawFile, JSON.stringify(payload));
  return payload;
}

/* ------------------------------- Wikidata (QLever) ------------------------------- */
const QL = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
const QLP = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>
`;
const QL_STATE = `VALUES ?stcls { wd:Q12443800 wd:Q467745 } ?item wdt:P131+ ?state. ?state wdt:P31 ?stcls; rdfs:label ?stateLabel. FILTER(LANG(?stateLabel)="en")`;
async function qlever(query, label) {
  const t0 = Date.now();
  const j = await fetchJson(QL, { method: 'POST', headers: { 'Content-Type': 'application/sparql-query', Accept: 'application/sparql-results+json' }, body: query }, 180000, 3);
  console.log(`[wikidata] ${label}: ${j.results.bindings.length} rows (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  return j.results.bindings;
}
const QL_QUERIES = [
  ['tourism', `VALUES ?cls { wd:Q570116 wd:Q128335 wd:Q33506 wd:Q109607 wd:Q34038 wd:Q22698 wd:Q40080 wd:Q23397 wd:Q35509 wd:Q4989906 wd:Q43501 wd:Q1202794 wd:Q473972 wd:Q483110 }`],
  ['education', `VALUES ?cls { wd:Q3918 wd:Q189004 wd:Q38723 }`],
  ['hospitals', `VALUES ?cls { wd:Q16917 wd:Q1059324 }`],
];
async function fetchWikidataAll() {
  const cacheFile = `${RAW_DIR}/wikidata.json`;
  if (fs.existsSync(cacheFile)) { const c = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); if (c && c.generatedAt) { console.log('[wikidata] cache hit'); return c; } }
  const buckets = {};
  for (const [kind, classes] of QL_QUERIES) {
    const q = QLP + `SELECT ?item ?itemLabel ?desc ?coord ?img ?stateLabel WHERE {
      ${classes}
      ?item wdt:P31 ?cls; wdt:P17 wd:Q668; wdt:P625 ?coord.
      ${QL_STATE}
      ?item rdfs:label ?itemLabel. FILTER(LANG(?itemLabel)="en")
      OPTIONAL { ?item wdt:P18 ?img. }
      OPTIONAL { ?item schema:description ?desc. FILTER(LANG(?desc)="en") }
    }`;
    let rows; try { rows = await qlever(q, kind); } catch (e) { console.log('[wikidata] failed', kind, e.message); rows = []; }
    for (const r of rows) {
      const st = stateSlugFromName(r.stateLabel && r.stateLabel.value); if (!st) continue;
      const m = /POINT\(([-\d.]+)\s+([-\d.]+)\)/.exec((r.coord && r.coord.value) || ''); if (!m) continue;
      const lon = +m[1], lat = +m[2]; if (!(lat > 6 && lat < 38 && lon > 68 && lon < 98)) continue;
      const title = r.itemLabel && r.itemLabel.value; if (!title) continue;
      let tabGroup, mapCategory, subType;
      if (kind === 'education') { tabGroup = 'schools'; mapCategory = 'school'; subType = wikiSubType(title, 'education', false); }
      else if (kind === 'hospitals') { tabGroup = 'hospitals'; mapCategory = 'hospital'; subType = 'Hospital'; }
      else { tabGroup = 'tourism'; mapCategory = 'tourism'; subType = wikiSubType(title, 'tourism', false); }
      let img = (r.img && r.img.value) || '';
      if (img) img = img.replace(/^http:/, 'https:') + (img.indexOf('?') > -1 ? '&' : '?') + 'width=320';
      const desc = (r.desc && r.desc.value) || '';
      const qid = String(r.item.value).split('/').pop();
      (buckets[st] = buckets[st] || []).push({
        id: 'wd-' + qid, name: title, category: mapCategory, mapCategory, tabGroup, subType,
        address: '', lat: +lat.toFixed(5), lon: +lon.toFixed(5), website: 'https://www.wikidata.org/wiki/' + qid,
        source: 'Wikidata', imageUrl: img, summary: desc ? titleCase(desc.slice(0, 1)) + desc.slice(1) : ''
      });
    }
  }
  const payload = { generatedAt: new Date().toISOString(), buckets };
  fs.writeFileSync(cacheFile, JSON.stringify(payload));
  return payload;
}

/* ------------------------------- Merge ------------------------------- */
function dedupeName(s) {
  let n = norm(s); n = n.replace(/\b(h o|ho|head post office)\b/g, 'post office').replace(/\b(s o|so|sub post office)\b/g, 'post office').replace(/\b(b o|bo|branch post office)\b/g, 'post office');
  return n.replace(/\b(the|shri|sri|smt)\b/g, ' ').replace(/\s+/g, ' ').trim();
}
function similarName(a, b) {
  const A = dedupeName(a), B = dedupeName(b); if (!A || !B) return false;
  if (A === B) return true;
  const ca = A.replace(/\s+/g, ''), cb = B.replace(/\s+/g, '');
  if (ca === cb) return true;
  const short = ca.length <= cb.length ? ca : cb, long = ca.length <= cb.length ? cb : ca;
  if (short.length >= 6 && long.indexOf(short) > -1) return true;
  const ta = A.split(' ').filter(x => x.length > 2), tb = B.split(' ').filter(x => x.length > 2);
  if (!ta.length || !tb.length) return false;
  const hit = ta.filter(x => tb.indexOf(x) > -1).length;
  return hit / Math.min(ta.length, tb.length) >= 0.75 && hit >= 2;
}
function richness(p) {
  return (p.address ? 1 : 0) + (p.phone ? 1 : 0) + (p.website ? 1 : 0) + (p.hours ? 1 : 0) + (p.operator ? 1 : 0) + (p.imageUrl ? 3 : 0) + (p.summary ? 2 : 0) + (p.source && (p.source.includes('Wikipedia') || p.source.includes('Wikidata')) ? 2 : 0) + (p.source === 'OpenStreetMap' ? 1 : 0);
}
function dedupe(items) {
  const groups = {}; items.forEach(p => (groups[p.tabGroup] = groups[p.tabGroup] || []).push(p));
  const out = [];
  for (const g of Object.keys(groups)) {
    const list = groups[g].slice().sort((a, b) => richness(b) - richness(a));
    const kept = [];
    for (const p of list) {
      let merged = false;
      for (const q of kept) {
        if (haversineKm(p.lat, p.lon, q.lat, q.lon) * 1000 <= 220 && similarName(p.name, q.name)) {
          for (const f of ['address', 'phone', 'website', 'hours', 'operator', 'imageUrl', 'summary']) if (!q[f] && p[f]) q[f] = p[f];
          if (p.source && q.source.indexOf(p.source) === -1) q.source += ' + ' + p.source;
          merged = true; break;
        }
      }
      if (!merged) kept.push({ ...p });
    }
    out.push(...kept);
  }
  return out;
}
function compact(item) {
  const o = { id: item.id, name: item.name, category: item.category, mapCategory: item.mapCategory || item.category, tabGroup: item.tabGroup, subType: item.subType, lat: item.lat, lon: item.lon, source: item.source };
  for (const f of ['address', 'phone', 'website', 'hours', 'operator', 'imageUrl', 'summary']) if (item[f]) o[f] = item[f];
  return o;
}
async function mergeState(state, wd) {
  const osmRaw = fs.existsSync(`${RAW_DIR}/${state.slug}.overpass.json`) ? JSON.parse(fs.readFileSync(`${RAW_DIR}/${state.slug}.overpass.json`, 'utf8')) : {};
  const wikiRaw = fs.existsSync(`${RAW_DIR}/${state.slug}.wiki.json`) ? JSON.parse(fs.readFileSync(`${RAW_DIR}/${state.slug}.wiki.json`, 'utf8')) : { items: [] };
  const wiki2 = fs.existsSync(`${RAW_DIR}/${state.slug}.wiki2.json`) ? JSON.parse(fs.readFileSync(`${RAW_DIR}/${state.slug}.wiki2.json`, 'utf8')) : { items: [] };
  const osm = Object.values(osmRaw).flat();
  const wdItems = (wd && wd.buckets && wd.buckets[state.slug]) || [];
  const all = dedupe([...wikiRaw.items, ...wiki2.items, ...wdItems, ...osm]).map(compact);
  const counts = { hospitals: 0, schools: 0, government: 0, utility: 0, tourism: 0 };
  for (const it of all) if (counts[it.tabGroup] != null) counts[it.tabGroup]++;
  const out = {
    state: state.name, slug: state.slug, generatedAt: new Date().toISOString(),
    sources: { openstreetmap: osm.length, wikipedia: wikiRaw.items.length + wiki2.items.length, wikidata: wdItems.length },
    counts, total: all.length, items: all,
  };
  const outFile = `${OUT_DIR}/${state.slug}.json`;
  fs.writeFileSync(outFile, JSON.stringify(out));
  console.log(`[merge ${state.slug}] ${all.length} items (${(fs.statSync(outFile).size / 1024).toFixed(0)} KB) ${JSON.stringify(counts)}`);
  return out;
}

/* ------------------------------- CLI ------------------------------- */
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] == null ? true : m[2]] : [a, true]; }));
const onlyStates = args.states ? String(args.states).split(',').map(s => s.trim().toLowerCase()) : null;
const selected = STATES.filter(s => !onlyStates || onlyStates.includes(s.slug));
const flag = (name) => args[name] === true || args[name] === 'true';
const onlyMode = args.only ? String(args.only) : '';

async function pool(items, n, fn) {
  let idx = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (idx < items.length) { const it = items[idx++]; await fn(it); }
  }));
}

async function main() {
  const doWiki = !onlyMode || onlyMode === 'wiki';
  const doOsm = !onlyMode || onlyMode === 'overpass';
  const doWb = !onlyMode || onlyMode === 'wikidata' || onlyMode === 'merge';
  const doMerge = !onlyMode || onlyMode === 'merge';

  let wd = null;
  if (doWb) wd = await fetchWikidataAll();

  if (doWiki) {
    await pool(selected, Number(args.workers || 3), async (state) => {
      try { await fetchWikiState(state); } catch (e) { console.log(`[wiki ${state.slug}] FAILED`, e.message); }
    });
  }
  if (doOsm) {
    // 2 parallel states: enough speed without hammering the public mirrors.
    await pool(selected, Number(args.osmWorkers || 2), async (state) => {
      try { await fetchOverpassState(state); } catch (e) { console.log(`[osm ${state.slug}] FAILED`, e.message); }
    });
  }
  if (doMerge) {
    const index = [];
    for (const state of selected) {
      try { const out = await mergeState(state, wd); index.push({ state: state.name, slug: state.slug, total: out.total, counts: out.counts, generatedAt: out.generatedAt }); } catch (e) { console.log(`[merge ${state.slug}] FAILED`, e.message); }
    }
    if (!onlyStates) {
      // rebuild index from all state files
      const all = STATES.map(s => { const f = `${OUT_DIR}/${s.slug}.json`; if (!fs.existsSync(f)) return null; const j = JSON.parse(fs.readFileSync(f, 'utf8')); return { state: s.name, slug: s.slug, total: j.total, counts: j.counts, generatedAt: j.generatedAt }; }).filter(Boolean);
      fs.writeFileSync(`${OUT_DIR}/index.json`, JSON.stringify({ generatedAt: new Date().toISOString(), states: all }));
      console.log(`[index] ${all.length} states`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });

