// Fix UTF-8-mojibake (double-encoded Arabic) in public/ files damaged by a
// PowerShell rewrite. For each file we try the exact inverse transform:
//   text --(encode as latin1 bytes)--> bytes --(decode as utf8)--> fixed text
// applied repeatedly while it keeps removing mojibake markers. Files without
// markers are left untouched. Writes are UTF-8 without BOM via node fs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Only frontend files are ever touched; functions/ and lib/ are never listed.
const TARGETS = [
  'public/index.html', 'public/collections.html', 'public/contact.html',
  'public/checkout.html', 'public/login.html', 'public/order-success.html',
  'public/orders.html', 'public/policy.html', 'public/product.html',
  'public/profile.html', 'public/story.html', 'public/track.html',
  'public/wishlist.html', 'public/admin.html',
  'public/js/collections.js', 'public/js/index.js', 'public/js/product.js',
  'public/js/checkout.js', 'public/js/orders.js', 'public/js/wishlist.js',
  'public/js/profile.js', 'public/js/contact.js', 'public/js/login.js',
  'public/js/track-2.js', 'public/js/order-success.js', 'public/js/policy.js',
  'public/maison.js', 'public/maison.css',
];

const MARKERS = ['Ù', 'Ø', 'â€', 'Ã', 'Â·', 'Â', '�'];

function countMarkers(s) {
  return MARKERS.reduce((n, m) => n + s.split(m).length - 1, 0);
}
function unmojibakeOnce(s) {
  // Interpret each char code as a byte (latin1), then decode those bytes as UTF-8.
  const bytes = Buffer.from(s, 'latin1');
  return bytes.toString('utf8');
}
function fixText(s) {
  let cur = s;
  for (let i = 0; i < 4; i++) {
    const before = countMarkers(cur);
    if (before === 0) break;
    let next;
    try { next = unmojibakeOnce(cur); } catch { break; }
    if (next.includes('�')) break; // lossy step would corrupt further; stop
    if (countMarkers(next) >= before) break;
    cur = next;
  }
  return cur;
}

let changed = 0;
for (const rel of TARGETS) {
  const path = join(ROOT, rel);
  let raw;
  try { raw = readFileSync(path, 'utf8'); } catch { console.log('SKIP (missing)', rel); continue; }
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
