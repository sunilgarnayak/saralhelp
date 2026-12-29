/* Upload wp/ assets for the Education Atlas to R2 (new version keys only). */
import fs from 'node:fs';
import { putR2Object } from '../agent/lib/r2.mjs';

const assets = [
  ['wp/edu-atlas.v1.css', 'media/site/edu-atlas.v1.css', 'text/css; charset=utf-8'],
  ['wp/edu-atlas.js', 'media/site/edu-atlas.v2.js', 'application/javascript; charset=utf-8'],
  ['wp/local-tabs.js', 'media/site/local-tabs.v9.js', 'application/javascript; charset=utf-8']
];
for (const [file, key, type] of assets) {
  const body = fs.readFileSync(file);
  await putR2Object({ key, body, contentType: type, cacheControl: 'public, max-age=31536000, immutable' });
  console.log('ok', key, body.length, 'bytes');
}

