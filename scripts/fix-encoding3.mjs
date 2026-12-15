// Repair double-encoded Arabic in public/ HTML files only.
// Damage: original UTF-8 bytes were read as Windows-1252 and re-saved as UTF-8.
// Exact inverse: map every char back to its CP1252 byte (incl. 0x80-0x9F
// printable mappings), then decode those bytes as UTF-8. Repeated while it
// improves. Only writes when mojibake markers strictly decrease.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS = [
  'public/index.html', 'public/collections.html', 'public/contact.html',
  'public/checkout.html', 'public/login.html', 'public/order-success.html',
  'public/orders.html', 'public/policy.html', 'public/product.html',
  'public/profile.html', 'public/story.html', 'public/track.html',
  'public/wishlist.html',
];

const HIGH = {0x80:0x20AC,0x81:0x81,0x82:0x201A,0x83:0x0192,0x84:0x201E,0x85:0x2026,0x86:0x2020,0x87:0x2021,0x88:0x02C6,0x89:0x2030,0x8A:0x0160,0x8B:0x2039,0x8C:0x0152,0x8D:0x8D,0x8E:0x017D,0x8F:0x8F,0x90:0x90,0x91:0x2018,0x92:0x2019,0x93:0x201C,0x94:0x201D,0x95:0x2022,0x96:0x2013,0x97:0x2014,0x98:0x02DC,0x99:0x2122,0x9A:0x0161,0x9B:0x203A,0x9C:0x0153,0x9D:0x9D,0x9E:0x017E,0x9F:0x0178};
const REV = new Map();
for (let b = 0; b < 256; b++) REV.set(HIGH[b] !== undefined ? HIGH[b] : b, b);

const MARKERS = ['Ù', 'Ø', 'â€', 'Ã', 'Â·', 'Â', '�'];
const countMarkers = s => MARKERS.reduce((n, m) => n + s.split(m).length - 1, 0);

function unmojibakeOnce(s) {
  const bytes = [];
  for (const ch of s) {
    const b = REV.get(ch.codePointAt(0));
    if (b === undefined) return null;
    bytes.push(b);
  }
  return Buffer.from(bytes).toString('utf8');
}
function fixText(s) {
  let cur = s;
  for (let i = 0; i < 4; i++) {
    const before = countMarkers(cur);
    if (before === 0) break;
    const next = unmojibakeOnce(cur);
    if (next == null || next.includes('�')) break;
    if (countMarkers(next) >= before) break;
    cur = next;
  }
  return cur;
}

let changed = 0;
for (const rel of TARGETS) {
  const path = join(ROOT, rel);
  const raw = readFileSync(path, 'utf8');
  const before = countMarkers(raw);
  if (before === 0) { console.log('OK      ', rel); continue; }
  const fixed = fixText(raw);
  const after = countMarkers(fixed);
  if (after < before) {
    writeFileSync(path, fixed, 'utf8');
    changed++;
    console.log(`FIXED   ${rel}  markers ${before} -> ${after}`);
  } else {
    console.log(`WARN    ${rel}  markers ${before} -> ${after} (not written)`);
  }
}
console.log('DONE. Files fixed:', changed);
