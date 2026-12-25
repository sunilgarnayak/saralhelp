// Unions the monthly sweep's per-shard files (data/reps/out/verified-fields.shard-<i>.json) into the store,
// keeping the most recently checked record per representative, then publishes the result the site reads:
// data/reps/verified-fields.json + data/reps/out/verified-fields.v1.json + R2 media/site/data/reps/verified-fields.v1.json.
// A field only exists in these files if its quote was found verbatim in a page we fetched (see enrich-worker).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { putR2Object } from '../../agent/lib/r2.mjs';

const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../'), 'data/reps');
const STORE = path.join(OUT, 'verified-fields.json');
const R2_KEY = 'media/site/data/reps/verified-fields.v1.json';

const store = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : {};
const shards = fs.readdirSync(path.join(OUT, 'out')).filter((f) => /^verified-fields\.shard-\d+\.json$/.test(f));
let added = 0, updated = 0;
for (const f of shards) {
  const part = JSON.parse(fs.readFileSync(path.join(OUT, 'out', f), 'utf8'));
  for (const [id, rec] of Object.entries(part)) {
    const cur = store[id];
    if (!cur) { store[id] = rec; added++; continue; }
    if (Date.parse(rec.checked || 0) >= Date.parse(cur.checked || 0)) { store[id] = rec; updated++; }
  }
}
const body = JSON.stringify(store);
fs.writeFileSync(STORE, JSON.stringify(store, null, 1));
fs.writeFileSync(path.join(OUT, 'out', 'verified-fields.v1.json'), body);
await putR2Object({ key: R2_KEY, body, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=300' });
for (const f of shards) fs.unlinkSync(path.join(OUT, 'out', f));

const recs = Object.values(store);
const byField = {};
for (const r of recs) for (const k of Object.keys(r.fields || {})) byField[k] = (byField[k] || 0) + 1;
console.log('merged', shards.length, 'shards |', added, 'new |', updated, 'refreshed |', recs.length, 'stored |', JSON.stringify(byField), '| uploaded', R2_KEY);
