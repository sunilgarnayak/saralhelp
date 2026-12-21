// Token contrast check for the Find Routes badge/mode tone pairs (light + dark).
// Run: node .ai/qa/findroutes-contrast.mjs
import fs from 'node:fs';

const css = fs.readFileSync('wp/find-routes.css', 'utf8');

function tok(sel, name) {
  const start = css.indexOf(sel);
  if (start < 0) return null;
  const body = css.slice(start, css.indexOf('}', start));
  const m = body.match(new RegExp('--' + name + ':\\s*([^;]+);'));
  return m ? m[1].trim() : null;
}
const darkSel = '[data-theme="dark"]';
const light = (n) => tok('.shfr {', n) || tok('.shfr{', n);
const dark = (n) => tok(darkSel, n) || light(n);

function parse(c) {
  if (!c) return [0, 0, 0, 1];
  let m = c.match(/rgba?\(([^)]+)\)/);
  if (m) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; }
  m = c.match(/#([0-9a-f]{6})/i);
  if (m) { const h = m[1]; return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]; }
  return [0, 0, 0, 1];
}
const over = (fg, bg) => [fg[0] * fg[3] + bg[0] * (1 - fg[3]), fg[1] * fg[3] + bg[1] * (1 - fg[3]), fg[2] * fg[3] + bg[2] * (1 - fg[3]), 1];
const lum = (c) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const ratio = (a, b) => {
  const l1 = lum(a), l2 = lum(b);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
};

const fails = [];
function check(theme, label, softTok, strongTok, get, card) {
  const soft = get(softTok), strong = get(strongTok);
  if (!soft || !strong) { fails.push(theme + ' ' + label + ': token missing'); return; }
  const bg = over(parse(soft), parse(card));
  const r = ratio(parse(strong), bg);
  console.log(theme.padEnd(5), label.padEnd(10), r.toFixed(2) + ':1', '(10.5px bold needs 4.5:1)');
  if (r < 4.5) fails.push(theme + ' ' + label + ' ' + r + ':1');
}

for (const [theme, get] of [['light', light], ['dark', dark]]) {
  const card = get('shfr-card') || get('shfr-surface') || '#ffffff';
  check(theme, 'bus', 'shfr-bus-soft', 'shfr-bus', get, card);
  check(theme, 'rec', 'shfr-pos-soft', 'shfr-pos', get, card);
  check(theme, 'air', 'shfr-air-soft', 'shfr-air', get, card);
}

if (fails.length) { console.error('FAIL\n' + fails.join('\n')); process.exit(1); }
console.log('find-routes tone contrast: all pairs pass AA');
