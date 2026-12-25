// Region lock (owner directive 2026-12-20, D-072): India-category stories never drift into International
// categories and International stories never drift into India categories. Deterministic post-triage
// remap of the LLM's category_slug, keyed on India vs foreign markers in title + summary.
// Pairs mirror the /news/ region bar (wp/section-nav.js NEWS_REGIONS).
// Self-check: node agent/lib/region.mjs --test

export const INDIA_CATS = new Set([
  'india-civic', 'politics', 'schemes-policy', 'economy', 'stock-market', 'company-news', 'mf-insurance',
  'finance-tax', 'education-jobs', 'tech-cyber', 'entertainment', 'travel-weather', 'sports', 'opinion', 'celebrity',
]);
export const INTL_CATS = new Set([
  'geopolitics-conflict', 'us-americas', 'asia-neighbourhood', 'global-economy-markets', 'tech-ai',
  'climate-science', 'global-sports', 'culture-entertainment', 'opinion-explainers', 'international',
]);

// International -> India equivalents
export const INTL_TO_INDIA = {
  'geopolitics-conflict': 'politics', 'us-americas': 'politics', 'asia-neighbourhood': 'india-civic',
  international: 'top-stories', 'global-economy-markets': 'economy', 'tech-ai': 'tech-cyber',
  'global-sports': 'sports', 'culture-entertainment': 'entertainment', 'climate-science': 'travel-weather',
  'opinion-explainers': 'opinion',
};
// India -> International equivalents (india-civic picks us-americas / asia-neighbourhood by sub-region first)
export const INDIA_TO_INTL = {
  politics: 'geopolitics-conflict', 'schemes-policy': 'geopolitics-conflict', 'india-civic': 'geopolitics-conflict',
  economy: 'global-economy-markets', 'stock-market': 'global-economy-markets', 'company-news': 'global-economy-markets',
  'mf-insurance': 'global-economy-markets', 'finance-tax': 'global-economy-markets', 'tech-cyber': 'tech-ai',
  sports: 'global-sports', entertainment: 'culture-entertainment', celebrity: 'culture-entertainment',
  'education-jobs': 'culture-entertainment', 'travel-weather': 'climate-science', opinion: 'opinion-explainers',
};

// Marker lists are lowercase phrases; matched as whole words/phrases (not inside longer words).
export const INDIA_MARKERS = [
  'india', 'indian', 'indians', 'bharat', 'new delhi', 'delhi', 'mumbai', 'kolkata', 'chennai', 'bengaluru', 'bangalore',
  'hyderabad', 'ahmedabad', 'pune', 'kerala', 'karnataka', 'tamil nadu', 'telangana', 'andhra pradesh', 'odisha', 'west bengal',
  'gujarat', 'rajasthan', 'punjab', 'haryana', 'jharkhand', 'bihar', 'assam', 'maharashtra', 'madhya pradesh', 'uttar pradesh',
  'uttarakhand', 'himachal', 'goa', 'jammu', 'kashmir', 'ladakh', 'chandigarh', 'lucknow', 'patna', 'bhopal', 'jaipur', 'surat',
  'nagpur', 'indore', 'coimbatore', 'kochi', 'thiruvananthapuram', 'visakhapatnam', 'tripura', 'manipur', 'meghalaya', 'mizoram',
  'nagaland', 'sikkim', 'arunachal', 'modi', 'amit shah', 'rahul gandhi', 'jaishankar', 'bjp', 'dmk', 'tmc', 'aap', 'rbi',
  'sebi', 'sensex', 'nifty', 'rupee', 'rupees', 'crore', 'crores', 'lakh', 'lakhs', '₹', 'imd', 'upsc', 'aadhaar', 'upi',
  'panchayat', 'lok sabha', 'rajya sabha', 'delhi high court', 'indian army', 'indian navy', 'indian air force', 'isro', 'drdo',
  'bcci', 'ipl', 'ranji', 'indian super league', 'hockey india', 'santosh trophy', 'durand cup', 'bollywood', 'gst', 'ayushman',
  'mea', 'external affairs ministry', 'nda', 'opposition mla', 'mla', 'sarpanch', 'tehsildar', 'district magistrate', 'kisan',
  'neet', 'jee', 'cbse', 'icse', 'nta', 'rrb', 'ibps', 'ssc', 'upsc', 'iit', 'iim', 'aiims', 'natgrid', 'narco', 'pmo',
];
export const INTL_MARKERS = [
  'u.s', 'usa', 'united states', 'america', 'american', 'americans', 'washington', 'white house', 'trump', 'biden', 'harris',
  'pentagon', 'canada', 'canadian', 'mexico', 'brazil', 'brazilian', 'bolsonaro', 'lula', 'argentina', 'chile', 'venezuela',
  'colombia', 'peru', 'ecuador', 'uruguay', 'paraguay', 'bolivia', 'cuba', 'haiti', 'jamaica', 'new york', 'california', 'texas',
  'florida', 'hollywood', 'wall street', 'nasdaq', 'dow jones', 'nvidia', 'tesla', 'openai', 'google', 'meta', 'microsoft', 'amazon',
  'apple', 'britain', 'british', 'uk', 'u.k', 'united kingdom', 'england', 'london', 'ofcom', 'bbc', 'france', 'french',
  'paris', 'germany', 'german', 'berlin', 'italy', 'italian', 'rome', 'spain', 'spanish', 'madrid', 'europe', 'european union',
  'eu', 'ecb', 'nato', 'russia', 'russian', 'moscow', 'ukraine', 'ukrainian', 'kyiv', 'kremlin', 'putin', 'zelensky', 'romania',
  'poland', 'hungary', 'greece', 'turkey', 'ankara', 'erdogan', 'china', 'chinese', 'beijing', 'xi jinping', 'japan', 'japanese',
  'tokyo', 'boj', 'bank of japan', 'south korea', 'north korea', 'korea', 'seoul', 'pyongyang', 'pakistan', 'pakistani', 'islamabad',
  'bangladesh', 'dhaka', 'sri lanka', 'colombo', 'nepal', 'kathmandu', 'bhutan', 'myanmar', 'afghanistan', 'kabul', 'maldives',
  'iran', 'iranian', 'tehran', 'israel', 'israeli', 'gaza', 'hamas', 'hezbollah', 'lebanon', 'syria', 'iraq', 'saudi', 'riyadh',
  'uae', 'dubai', 'qatar', 'egypt', 'cairo', 'united nations', 'un security council', 'south africa', 'nigeria', 'kenya', 'ethiopia',
  'sudan', 'somalia', 'south sudan', 'philippines', 'indonesia', 'jakarta', 'malaysia', 'kuala lumpur', 'singapore', 'thailand',
  'bangkok', 'vietnam', 'hanoi', 'hong kong', 'taiwan', 'taipei', 'australia', 'australian', 'sydney', 'canberra', 'new zealand',
  'bitcoin', 'crypto', 'cryptocurrency', 'federal reserve', 'wall street', 'haaland', 'premier league', 'la liga', 'fifa',
  'world cup', 'oscars', 'grammy', 'emmy', 'netflix', 'nasa', 'spacex', 'lutnick', 'blanche', 'mangione', 'awami',
  'snl', 'saturday night live', 'chalamet', 'zoey deutch', 'st barts', 'st. barts',
];
// Sub-region hints for india-civic -> us-americas / asia-neighbourhood
const US_MARKERS = ['u.s', 'usa', 'united states', 'america', 'american', 'washington', 'white house', 'trump', 'biden', 'harris', 'pentagon', 'epa', 'lutnick', 'blanche', 'justice department', 'mangione', 'canada', 'mexico', 'brazil', 'bolsonaro', 'lula', 'argentina', 'chile', 'venezuela', 'colombia', 'peru', 'ecuador', 'new york', 'california', 'texas', 'florida', 'hollywood', 'wall street', 'nasdaq', 'dow jones'];
const ASIA_MARKERS = ['pakistan', 'bangladesh', 'sri lanka', 'nepal', 'bhutan', 'myanmar', 'afghanistan', 'maldives', 'china', 'chinese', 'japan', 'japanese', 'korea', 'indonesia', 'philippines', 'malaysia', 'singapore', 'thailand', 'vietnam', 'hong kong', 'taiwan', 'asia'];

const rxCache = new Map();
function markerRx(phrase) {
  let rx = rxCache.get(phrase);
  if (!rx) {
    const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const head = /^[a-z0-9]/.test(phrase) ? '(?<![a-z0-9])' : '';
    const tail = /[a-z0-9]$/.test(phrase) ? '(?![a-z0-9])' : '';
    rx = new RegExp(head + esc + tail, 'g');
    rxCache.set(phrase, rx);
  }
  return rx;
}
const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

export function scoreMarkers(text, markers) {
  const t = plain(text);
  if (!t) return { score: 0, hits: [] };
  let score = 0; const hits = [];
  for (const m of markers) {
    rxCache.delete(m);
    const n = (t.match(markerRx(m)) || []).length;
    if (n) { score += Math.min(n, 2); hits.push(m); }
  }
  return { score, hits };
}

export function classifyRegion({ title = '', summary = '', category_hint = '' } = {}) {
  const ti = scoreMarkers(title, INDIA_MARKERS), ts = scoreMarkers(summary, INDIA_MARKERS);
  const tx = scoreMarkers(title, INTL_MARKERS), sx = scoreMarkers(summary, INTL_MARKERS);
  let india = ti.score * 2 + ts.score, intl = tx.score * 2 + sx.score;
  // Upper-case "US" in the raw text is unambiguously the United States (lowercase "us" is a pronoun).
  const usHits = (String(title).match(/\bUS\b/g) || []).length + (String(summary).match(/\bUS\b/g) || []).length;
  if (usHits) intl += Math.min(usHits, 2);
  // India as the lead actor of the headline ("India seals …", "India, EU trade deal …") outranks foreign
  // names in the same headline: owner rule, India's trade/foreign-policy decision is an India story.
  const leadIndia = /^\s*(?:india|indian)\b/i.test(plain(title));
  if (leadIndia) india += 4;
  // A headline that opens with India/Indian is an India story even when it lists several foreign partners.
  let region = leadIndia ? 'india' : india > intl ? 'india' : intl > india ? 'intl' : 'neutral';
  if (region === 'neutral' && (india > 0 || intl > 0 || leadIndia || usHits)) {
    // tie with both sides present: the feed's own hint breaks the tie
    if (INDIA_CATS.has(category_hint) && !INTL_CATS.has(category_hint)) region = 'india';
    else if (INTL_CATS.has(category_hint) && !INDIA_CATS.has(category_hint)) region = 'intl';
  }
  const hits = [...new Set([...ti.hits, ...ts.hits, ...tx.hits, ...sx.hits])];
  if (leadIndia) hits.push('^india');
  if (usHits) hits.push('US');
  return { region, india, intl, hits };
}

export function subregionOf({ title = '', summary = '' } = {}) {
  const text = `${title} ${summary}`;
  const us = scoreMarkers(text, US_MARKERS).score, asia = scoreMarkers(text, ASIA_MARKERS).score;
  return us > asia ? 'us' : asia > us ? 'asia' : 'world';
}

// Returns the category slug after the region lock (unchanged when the item is neutral or already in-region).
export function enforceRegion(slug, item = {}) {
  if (!slug || slug === 'top-stories') return slug;
  // item.category_hint (from the feed) wins the tie-break; otherwise the current slug is the hint,
  // so a tie between India and foreign markers leaves the slug where it is.
  const { region } = classifyRegion({ ...item, category_hint: item.category_hint || slug });
  if (region === 'india' && INTL_CATS.has(slug)) return INTL_TO_INDIA[slug] || slug;
  if (region === 'intl' && INDIA_CATS.has(slug)) {
    if (slug === 'india-civic' || slug === 'politics' || slug === 'schemes-policy') { const sub = subregionOf(item); return sub === 'us' ? 'us-americas' : sub === 'asia' ? 'asia-neighbourhood' : 'geopolitics-conflict'; }
    return INDIA_TO_INTL[slug] || slug;
  }
  return slug;
}

// Markets desks keep their category when the feed says so and the story stayed in-region (owner 2026-12-25,
// /finance/ market-news carousel): the LLM often files a Nifty/company feed item under Economy.
export function pinMarketDesk(slug, hint) {
  if ((hint === 'stock-market' || hint === 'company-news') && INDIA_CATS.has(slug)) return hint;
  return slug;
}

function selfTest() {
  const assert = (cond, msg) => { if (!cond) { console.error('FAIL ' + msg); process.exitCode = 1; } else console.log('ok   ' + msg); };
  const cases = [
    // [expected, current slug, title, summary]
    ['us-americas', 'politics', 'Trump EPA moves to roll back limits', 'The US agency said...'],
    ['global-sports', 'sports', 'Haaland hits hat-trick as Norway win', ''],
    ['global-sports', 'sports', 'South Africa vs England: opener hits century', ''],
    ['tech-ai', 'tech-cyber', 'OpenAI rolls out GPT-Live-1.2 with voice and video', ''],
    ['global-economy-markets', 'economy', 'BOJ and ECB signal diverging paths on rates', ''],
    ['global-economy-markets', 'finance-tax', 'Bitcoin slides as crypto trading cools', ''],
    ['india-civic', 'asia-neighbourhood', 'Jharkhand reports 14 new Covid cases', ''],
    ['economy', 'global-economy-markets', 'India to have lower tariffs than peers in US market: Goyal', 'New Delhi says the pact with the US...'],
    ['politics', 'geopolitics-conflict', 'India rejects Pakistan charges over border firing', 'New Delhi: External Affairs Ministry spokesperson said...'],
    ['sports', 'sports', 'India beat Australia in T20 series decider', ''],
    ['tech-cyber', 'tech-cyber', 'UPI fraud calls rise in Mumbai, RBI issues advisory', ''],
    ['politics', 'politics', 'Bengaluru auto driver jumps queue at protest', ''],
    ['culture-entertainment', 'entertainment', 'Married at First Sight UK cast urge Ofcom to investigate show', ''],
    ['global-sports', 'global-sports', 'Hong Kong body backs Olympic bid', ''],
    ['top-stories', 'top-stories', 'India announces new rail corridor', ''],
    ['asia-neighbourhood', 'politics', 'Nepal parliament clears budget amid protests', ''],
    ['politics', 'us-americas', 'Parliament adjourned amid sloganeering in Lok Sabha', ''],
    ['geopolitics-conflict', 'india-civic', 'France protests rage as police fire tear gas', ''],
    ['us-americas', 'politics', 'Brazil Congress approves new budget after marathon session', 'Brasilia: lawmakers voted...'],
    ['economy', 'economy', 'India seals 3 trade pacts with Canada US EU in 6 days', 'New Delhi: the commerce ministry said the pacts with Canada, the US and the EU...'],
    ['politics', 'geopolitics-conflict', 'India rejects Pakistan claim over border civilian killing', 'New Delhi: the army said Pakistan troops fired...'],
    ['global-economy-markets', 'stock-market', 'US bond market is flashing a weaker recession warning: Should the global economy worry?', ''],
    ['us-americas', 'politics', 'Blanche Contradicts Lutnick on Imminent Alice Huang Charges', 'The justice department said...'],
    ['culture-entertainment', 'entertainment', 'Zoey Deutch enjoys St. Barts bachelorette weekend ahead of wedding to Jimmy Tatro', ''],
    ['finance-tax', 'finance-tax', 'India, EU trade deal signed: Key highlights, benefits and how tariffs would change', 'India and the EU signed...'],
  ];
  for (const [exp, slug, title, summary] of cases) {
    const got = enforceRegion(slug, { title, summary });
    assert(got === exp, `${slug} -> ${got} (expected ${exp}) | ${title}`);
  }
  // safety: neutral text leaves slug unchanged; unknown slug unchanged
  assert(enforceRegion('politics', { title: 'Mystery object spotted in sky', summary: '' }) === 'politics', 'neutral leaves slug unchanged');
  assert(enforceRegion('horoscope-panchang', { title: 'Daily horoscope for December 21', summary: '' }) === 'horoscope-panchang', 'panchang unchanged');
  // markets desk pin: in-region market feeds keep their desk, foreign stories keep the region lock's answer
  assert(pinMarketDesk('economy', 'stock-market') === 'stock-market', 'market feed pins the desk');
  assert(pinMarketDesk('politics', 'company-news') === 'company-news', 'company feed pins the desk');
  assert(pinMarketDesk('global-economy-markets', 'stock-market') === 'global-economy-markets', 'foreign market story stays in the region lock');
  assert(pinMarketDesk('economy', 'economy') === 'economy', 'other hints do not pin');
}

import { pathToFileURL } from 'node:url';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) selfTest();
