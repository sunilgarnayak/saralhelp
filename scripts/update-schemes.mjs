#!/usr/bin/env node
// Schemes data update proposals — PROPOSE ONLY, never publishes.
// Reads public official feeds, asks NVIDIA LLM to flag scheme-related items,
// merges with the existing datasets in data/schemes/, and writes
// updates-pending.json + updates-pending.diff.txt for human review.
// NEVER modifies central-schemes.json / state-schemes.json / official-portals.json.
// Run from the repo root: node scripts/update-schemes.mjs (Node 20+, zero deps).

import { readFileSync, writeFileSync } from 'node:fs';

const OUT_JSON = 'data/schemes/updates-pending.json';
const OUT_DIFF = 'data/schemes/updates-pending.diff.txt';
const MAX_ITEMS_PER_FEED = 40;
const TITLE_MAX = 200;
const FETCH_TIMEOUT_MS = 20_000;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 SaralHelpDataBot/1.0 (+https://saralhelp.com)';

// Public official sources checked weekly. Add more entries (type: 'rss' | 'json')
// to extend coverage — parsing handles both generically.
const SOURCES = [
  {
    name: 'PIB (Press Information Bureau) RSS',
    url: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3',
    type: 'rss',
  },
  {
    name: 'myScheme schemes API',
    url: 'https://www.myscheme.gov.in/api/schemes',
    type: 'json',
  },
];

const SYSTEM_PROMPT = `You are a data assistant for SaralHelp, an Indian government welfare-schemes portal. You NEVER invent facts, figures, amounts, dates, deadlines, eligibility rules, scheme names or ministry names. From the numbered feed items given, extract ONLY items that are clearly about an Indian government welfare or public scheme. For each qualifying item output an object with exactly these fields:
- "title": the feed item title copied exactly, unmodified
- "source": the feed name given in the digest
- "url": the feed item link copied exactly
- "deptGuess": the ministry or department named in the title, or null if none
- "candidateUpdate": an object with:
  - "schemeIdHint": null unless a well-known existing scheme name appears verbatim in the title
  - "fieldChanged": one of "amount", "deadline", "eligibility", "new-scheme"
  - "statement": the single sentence from the title that justifies the proposal — copied exactly; never paraphrase, never add numbers or facts not in the title
Answer with JSON only, no prose, no code fences: {"items":[...]}. If nothing is scheme-related output {"items":[]}. Do not include items you are unsure about — omitting is always safer than guessing.`;

const SAFE_FIELDS = ['amount', 'deadline', 'eligibility', 'new-scheme'];

if (typeof fetch !== 'function') {
  console.error('update-schemes: global fetch not available (needs Node 18+). Skipped.');
  process.exit(0);
}

const apiKey = process.env.NVIDIA_API_KEY;
if (!apiKey) {
  console.error('NVIDIA_API_KEY secret not set — skipped (no proposals were generated).');
  process.exit(0);
}

const baseUrl =
  process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1/chat/completions';
const model = process.env.MODEL || 'meta/llama-3.3-70b-instruct';

// --- feed fetching / parsing -------------------------------------------------

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: '*/*' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function stripCdata(s) {
  return s.replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '').trim();
}

function parseRss(xml) {
  const items = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/g) || [];
  for (const block of blocks) {
    const title = (block.match(/<title>([\s\S]*?)<\/title>/) || [])[1];
    const link = (block.match(/<link>([\s\S]*?)<\/link>/) || [])[1];
    if (!title || !link) continue;
    items.push({ title: stripCdata(title), url: stripCdata(link) });
  }
  return items;
}

// Recursively find the first array whose items look like {title|name, ...}.
function pickArray(obj, depth = 0) {
  if (depth > 4 || obj === null || typeof obj !== 'object') return null;
  if (Array.isArray(obj)) {
    return obj.some(
      (it) => it && typeof it === 'object' && (it.title || it.schemeName || it.name)
    )
      ? obj
      : null;
  }
  for (const v of Object.values(obj)) {
    const found = pickArray(v, depth + 1);
    if (found) return found;
  }
  return null;
}

function parseJsonFeed(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  const arr = pickArray(data) || [];
  return arr
    .map((it) => ({
      title: String(it.title || it.schemeName || it.name || '').trim(),
      url: String(it.url || it.link || it.schemeUrl || `https://www.myscheme.gov.in`).trim(),
    }))
    .filter((it) => it.title);
}

// --- NVIDIA LLM call ----------------------------------------------------------

function extractJson(content) {
  // Defensive: strip fences, then take the outermost { ... } block.
  const cleaned = content.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('no JSON object in model reply');
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function askNvidia(digest) {
  const res = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      top_p: 0.7,
      max_tokens: 1024,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: digest },
      ],
    }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`NVIDIA API HTTP ${res.status}`);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('empty reply from NVIDIA API');
  return extractJson(content);
}

// --- merge with existing datasets ---------------------------------------------

function loadSchemes(file) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    return Array.isArray(parsed?.schemes) ? parsed.schemes : [];
  } catch (err) {
    console.error(`update-schemes: could not read ${file}: ${err.message}`);
    return [];
  }
}

function nameTokens(scheme) {
  const raw = `${scheme.name || ''} ${scheme.shortName || ''}`;
  return [...new Set(
    raw
      .toLowerCase()
      .split(/[^a-z0-9\u0900-\u097F]+/)
      .filter((t) => t.length >= 4)
  )];
}

// Token-match news items against existing scheme names/shortNames.
function matchScheme(item, index) {
  const haystack = `${item.title} ${item.deptGuess || ''}`.toLowerCase();
  for (const entry of index) {
    for (const token of entry.tokens) {
      if (haystack.includes(token)) {
        return { id: entry.id, name: entry.name };
      }
    }
  }
  return null;
}

// --- main -----------------------------------------------------------------------

async function main() {
  const sourcesChecked = [];
  const feedItems = [];

  for (const src of SOURCES) {
    const entry = { url: src.url, status: 'ok', count: 0 };
    try {
      const text = await fetchText(src.url);
      const items = src.type === 'rss' ? parseRss(text) : parseJsonFeed(text);
      entry.count = items.length;
      feedItems.push(...items.slice(0, MAX_ITEMS_PER_FEED).map((it) => ({ ...it, source: src.name })));
    } catch (err) {
      entry.status = `failed: ${err.message}`; // one feed failing never aborts the run
    }
    sourcesChecked.push(entry);
  }

  console.log(`update-schemes: fetched ${feedItems.length} feed items across ${sourcesChecked.length} sources.`);

  // Compact digest to keep the prompt small.
  const digest = feedItems
    .map((it, i) => {
      const title = it.title.length > TITLE_MAX ? `${it.title.slice(0, TITLE_MAX)}…` : it.title;
      return `${i + 1}. [feed: ${it.source}] ${title}\n   link: ${it.url}`;
    })
    .join('\n');

  let rawItems = [];
  if (feedItems.length === 0) {
    console.log('update-schemes: no feed items available — skipping LLM call.');
  } else {
    try {
      const parsed = await askNvidia(
        `Feed items:\n${digest}\n\nExtract scheme-related items per the system rules. JSON only.`
      );
      rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    } catch (err) {
      console.error(`update-schemes: NVIDIA API call failed (${err.message}) — no proposals generated.`);
    }
  }

  const index = [
    ...loadSchemes('data/schemes/central-schemes.json'),
    ...loadSchemes('data/schemes/state-schemes.json'),
  ].map((s) => ({ id: s.id, name: s.name, tokens: nameTokens(s) }));

  const proposals = [];
  for (const item of rawItems) {
    if (!item || !item.title || !item.candidateUpdate) continue;
    const fieldChanged = SAFE_FIELDS.includes(item.candidateUpdate.fieldChanged)
      ? item.candidateUpdate.fieldChanged
      : 'new-scheme';
    const matched = matchScheme(item, index);
    const kind = matched ? 'update-proposal' : 'add-proposal';
    const conf = item.candidateUpdate.statement && /^https?:\/\//.test(item.url || '')
      ? (matched ? 'medium' : 'low')
      : 'low';
    proposals.push({
      kind,
      confidence: conf,
      title: item.title,
      source: item.source || null,
      url: item.url || null,
      deptGuess: item.deptGuess || null,
      matchedScheme: matched,
      candidateUpdate: {
        schemeIdHint: matched?.id ?? item.candidateUpdate.schemeIdHint ?? null,
        fieldChanged,
        statement: item.candidateUpdate.statement || null,
      },
    });
  }

  const generatedAt = new Date().toISOString();
  const payload = {
    generatedAt,
    model,
    sourcesChecked,
    proposals,
    deployed: false,
  };
  writeFileSync(OUT_JSON, JSON.stringify(payload, null, 2) + '\n');
  writeFileSync(OUT_DIFF, buildDiff(payload));
  console.log(
    `update-schemes: wrote ${OUT_JSON} (${proposals.length} proposal${proposals.length === 1 ? '' : 's'}) and ${OUT_DIFF}. Nothing was published.`
  );
}

function buildDiff({ generatedAt, model, sourcesChecked, proposals }) {
  const lines = [
    'Schemes data update proposals — PROPOSALS ONLY, nothing here is published.',
    `Generated: ${generatedAt}`,
    `Model: ${model}`,
    'Sources checked: ' +
      sourcesChecked.map((s) => `${s.url} [${s.status}] (${s.count} items)`).join('; '),
    '',
  ];
  if (proposals.length === 0) {
    lines.push('No scheme-related items found this week. No action needed.');
  }
  proposals.forEach((p, i) => {
    lines.push(
      `[${i + 1}] ${p.kind.toUpperCase()} — confidence: ${p.confidence}`,
      `    Feed item: ${p.title}`,
      `    Source: ${p.url}`,
      `    Dept guess: ${p.deptGuess || 'n/a'}`,
      p.matchedScheme
        ? `    Matches existing scheme: ${p.matchedScheme.name} (${p.matchedScheme.id})`
        : '    Matches existing scheme: none (candidate new scheme)',
      `    Field: ${p.candidateUpdate.fieldChanged}`,
      `    Justification (exact quote): ${p.candidateUpdate.statement || 'n/a'}`,
      ''
    );
  });
  return lines.join('\n') + '\n';
}

main().catch((err) => {
  // Never leave the repo in a partial state: report and exit 0 so the workflow stays green.
  console.error(`update-schemes: run failed: ${err.message}. No files changed.`);
  process.exit(0);
});
