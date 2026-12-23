// Bank business-mix pipeline.
//   node bank-mix-pipeline.mjs deploy  -> uploads wp/bank-mix.json to R2 (short cache) + purges CF
//   node bank-mix-pipeline.mjs probe   -> probes NSE endpoints per mapped symbol (NSE currently
//                                         403s all non-browser paths from server IPs; when it
//                                         relents, raw snapshots land in .ai/nse-raw/ for curation)
// Data policy: only figures published by the banks (exchange filings / investor presentations)
// ever enter wp/bank-mix.json. No estimates. Banks without data render nothing on the site.
import fs from 'node:fs';
import path from 'node:path';
import { putR2Object } from '../lib/r2.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DATA = path.join(ROOT, 'wp', 'bank-mix.json');

const NSE_SYMBOLS = {
  'sbi': 'SBIN', 'pnb': 'PNB', 'canara-bank': 'CANBK', 'union-bank-of-india': 'UNIONBANK',
  'bank-of-india': 'BANKINDIA', 'bank-of-baroda': 'BANKBARODA', 'axis-bank': 'AXISBANK',
  'hdfc-bank': 'HDFCBANK', 'icici-bank': 'ICICIBANK', 'kotak-mahindra-bank': 'KOTAKBANK',
  'indusind-bank': 'INDUSINDBK', 'federal-bank': 'FEDERALBNK', 'idbi-bank': 'IDBI',
  'rbl-bank': 'RBLBANK', 'idfc-first-bank': 'IDFCFIRSTB', 'bandhan-bank': 'BANDHANBNK',
  'indian-bank': 'INDIANB', 'indian-overseas-bank': 'IOB', 'central-bank-of-india': 'CENTRALBK',
  'punjab-and-sind-bank': 'PUNJABBANK'
};

const cmd = process.argv[2] || 'deploy';

if (cmd === 'deploy') {
  const body = fs.readFileSync(DATA);
  const a = await putR2Object({ key: 'media/site/bank-mix.json', body, contentType: 'application/json', cacheControl: 'public, max-age=600' });
  console.log(JSON.stringify(a));
  if (a.ok) {
    const { loadEnv } = await import('../lib/env.mjs');
    const cfg = { token: process.env.CF_API_TOKEN || '', zoneId: process.env.CF_ZONE_ID || '' };
    try { Object.assign(cfg, loadEnv()); } catch (e) {}
    const res = await fetch('https://api.cloudflare.com/client/v4/zones/' + cfg.zoneId + '/purge_cache', {
      method: 'POST', headers: { authorization: 'Bearer ' + cfg.token, 'content-type': 'application/json' },
      body: JSON.stringify({ files: ['https://saralhelp.com/media/site/bank-mix.json'] })
    });
    console.log('cf-purge ' + res.status);
  }
} else if (cmd === 'probe') {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
  const H = { 'User-Agent': UA, 'Accept': 'application/json, text/plain, */*', 'Accept-Language': 'en-US,en;q=0.9', 'Referer': 'https://www.nseindia.com/' };
  const results = {};
  try {
    const r0 = await fetch('https://www.nseindia.com', { headers: { ...H, Accept: 'text/html' } });
    const cookies = (r0.headers.getSetCookie ? r0.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ');
    for (const [id, sym] of Object.entries(NSE_SYMBOLS)) {
      try {
        const r = await fetch('https://www.nseindia.com/api/quote-equity?symbol=' + sym, { headers: { ...H, Cookie: cookies } });
        results[id] = r.status;
        if (r.ok) {
          const j = await r.json();
          const dir = path.join(ROOT, '.ai', 'nse-raw');
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, sym + '.json'), JSON.stringify(j));
        }
      } catch (e) { results[id] = 'err:' + String(e).slice(0, 60); }
    }
  } catch (e) { results._bootstrap = String(e).slice(0, 120); }
  console.log(JSON.stringify(results));
} else {
  console.error('unknown command; use deploy|probe');
  process.exit(1);
}
