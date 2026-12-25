// Cloudflare R2 (S3-compatible) uploads for the image catalogue — Blueprint v2 §13.3.
// Serves /media/catalogue/* from R2 with long immutable cache. No SDK dependency (SigV4 via node:crypto).
import { createHash, createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { loadEnv } from './env.mjs';

export function r2Config() {
  loadEnv();
  return {
    accountId: process.env.R2_ACCOUNT_ID || '',
    accessKeyId: process.env.R2_ACCESS_KEY || '',
    secretAccessKey: process.env.R2_SECRET_KEY || '',
    bucket: process.env.R2_BUCKET || '',
    mediaBaseUrl: (process.env.MEDIA_BASE_URL || '').replace(/\/+$/, ''),
    mediaLocalDir: process.env.MEDIA_LOCAL_DIR || 'D:/saralhelp-media',
  };
}

export function r2Ready(cfg = r2Config()) {
  return Boolean(cfg.accountId && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucket);
}

const sha256hex = (data) => createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();
const rfc3986 = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

function signingKey(secret, date, region, service) {
  return hmac(hmac(hmac(hmac('AWS4' + secret, date), region), service), 'aws4_request');
}

export async function putR2Object({ key, body, contentType, contentEncoding, cacheControl = 'public, max-age=31536000, immutable', cfg = r2Config(), fetchImpl = fetch, now = new Date() }) {
  if (!r2Ready(cfg)) throw new Error('R2 credentials missing (R2_ACCOUNT_ID / R2_ACCESS_KEY / R2_SECRET_KEY / R2_BUCKET)');
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const region = 'auto';
  const service = 's3';
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const date = amzDate.slice(0, 8);
  const payloadHash = sha256hex(buf);
  const canonicalUri = `/${rfc3986(cfg.bucket)}/${String(key).split('/').map(rfc3986).join('/')}`;
  const headers = {
    'cache-control': cacheControl,
    'content-type': contentType || 'application/octet-stream',
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentEncoding) headers['content-encoding'] = contentEncoding;
  const signedNames = Object.keys(headers).sort();
  const canonicalHeaders = signedNames.map((k) => `${k}:${String(headers[k]).trim()}\n`).join('');
  const signedHeaders = signedNames.join(';');
  const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${date}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonicalRequest)].join('\n');
  const signature = createHmac('sha256', signingKey(cfg.secretAccessKey, date, region, service)).update(stringToSign).digest('hex');
  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const res = await fetchImpl(`https://${host}${canonicalUri}`, {
    method: 'PUT',
    headers: { ...headers, authorization },
    body: buf,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`R2 PUT ${key} -> ${res.status} ${text.slice(0, 200)}`);
  }
  return { ok: true, key, bytes: buf.length };
}

/**
 * Upload the processed variants for a catalogue record (hero/card/thumb/og if present)
 * to R2 under media/catalogue/<category>/<subject>/<filename>.
 */
export async function uploadCatalogueRecordMedia(record, opts = {}) {
  const cfg = opts.cfg || r2Config();
  if (!r2Ready(cfg)) return { ok: false, skipped: true, reason: 'missing_r2_credentials', uploaded: [] };
  const localRoot = opts.mediaLocalDir || cfg.mediaLocalDir;
  const uploaded = [];
  try {
    for (const [variant, url] of Object.entries(record.files || {})) {
      const name = basename(url);
      const local = join(localRoot, 'catalogue', record.category, record.subject, name);
      if (!existsSync(local)) continue;
      const body = readFileSync(local);
      const key = `media/catalogue/${record.category}/${record.subject}/${name}`;
      await putR2Object({ key, body, contentType: /\.jpe?g$/i.test(name) ? 'image/jpeg' : 'image/webp', cfg, ...(opts.putOpts || {}) });
      uploaded.push({ variant, key, bytes: body.length });
    }
    if (!uploaded.length) return { ok: false, reason: 'no_local_variants', uploaded };
    return { ok: true, uploaded };
  } catch (e) {
    return { ok: false, reason: String(e.message || e).slice(0, 200), uploaded };
  }
}
