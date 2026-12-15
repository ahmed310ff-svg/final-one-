// Finishing touches after the encoding repair:
// 1) Extract the Quiet Luxury layer from maison.css into public/luxury.css
//    (the HTML pages already link to /luxury.css, which did not exist).
// 2) Strip UTF-8 BOM from public/*.html so pages start cleanly.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');

const maisonCss = readFileSync(join(PUB, 'maison.css'), 'utf8');
const marker = '/* ===== Quiet Luxury Cinematic layer (frontend only) ===== */';
const at = maisonCss.indexOf(marker);
if (at === -1) {
  console.log('WARN luxury layer not found in maison.css');
} else {
  const layer = maisonCss.slice(at).replace(/\r\n/g, '\n');
  writeFileSync(join(PUB, 'luxury.css'), layer, 'utf8');
  console.log('WROTE public/luxury.css', layer.length, 'chars');
}

// Strip BOM from HTML pages (keep everything else byte-identical).
import { readdirSync } from 'node:fs';
for (const name of readdirSync(PUB)) {
  if (!name.endsWith('.html')) continue;
  const p = join(PUB, name);
  const buf = readFileSync(p);
  if (buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
    writeFileSync(p, buf.subarray(3));
    console.log('STRIPPED BOM', basename(p));
  }
}
console.log('DONE');
