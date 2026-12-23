// Repair data/credit-cards.json: cards-v3-fix.mjs appended a literal backslash-n after the JSON.
import fs from 'node:fs';
let t = fs.readFileSync('D:/project/website/data/credit-cards.json', 'utf8');
t = t.replace(/\\n\s*$/, '').trimEnd();
const doc = JSON.parse(t);
fs.writeFileSync('D:/project/website/data/credit-cards.json', JSON.stringify(doc, null, 2) + '\n');
console.log('repaired, cards:', doc.cards.length);
