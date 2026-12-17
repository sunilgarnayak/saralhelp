// JSON state helpers (state/*.json) — atomic-ish writes, never for secrets.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { REPO_ROOT } from './env.mjs';

export const STATE_DIR = join(REPO_ROOT, 'state');
export function readState(rel, fallback) {
  const p = join(STATE_DIR, rel);
  try { if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')); } catch {}
  return fallback;
}
export function writeState(rel, obj) {
  const p = join(STATE_DIR, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}
export function istNow() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().replace(/\.\d+Z$/, '+05:30');
}
export function istDate(d = new Date()) {
  return new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}
