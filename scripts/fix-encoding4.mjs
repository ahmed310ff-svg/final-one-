// Repair double-encoded Arabic in public/ HTML files only, segment-wise.
// The damage (UTF-8 bytes read as Windows-1252, re-saved as UTF-8) is exactly
// reversible on the Arabic segments. Healthy segments (ASCII/HTML) contain
// chars outside CP1252 (e.g. NBSP U+00A0 from byte 0xA0 is fine, but em-dashes
// and bullets that were originally valid UTF-8 also map back) — so we decode
// maximal runs of "mappable" chars and only accept a decode when it strictly
// reduces mojibake markers. This avoids corrupting healthy text.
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

function tryDecodeRun(run) {
  const bytes = [];
  for (const ch of run) {
    const b = REV.get(ch.codePointAt(0));
    if (b === undefined) return null;
    bytes.push(b);
  }
  const decoded = Buffer.from(bytes).toString('utf8');
  if (decoded.includes('�')) return null;
  if (countMarkers(decoded) >= countMarkers(run)) return null;
  return decoded;
}

function fixText(s) {
  // Split into maximal runs of mappable chars and pass other chars through.
  let out = '';
  let run = '';
  const flush = () => {
    if (!run) return;
    const dec = tryDecodeRun(run);
    out += dec !== null ? dec : run;
    run = '';
  };
  for (const ch of s) {
    if (REV.has(ch.codePointAt(0))) run += ch;
    else { flush(); out += ch; }
  }
  flush();
  // Arabic text may have been double-encoded twice in some lines; repeat once.
  if (countMarkers(out) > 0 && countMarkers(out) < countMarkers(s)) {
    let cur = out;
    for (let i = 0; i < 2; i++) {
      let o2 = '', r2 = '';
      const fl2 = () => { if (r2) { const d = tryDecodeRun(r2); o2 += d !== null ? d : r2; r2 = ''; } };
      for (const ch of cur) { if (REV.has(ch.codePointAt(0))) r2 += ch; else { fl2(); o2 += ch; } }
      fl2();
      if (countMarkers(o2) < countMarkers(cur)) cur = o2; else break;
    }
    out = cur;
  }
  return out;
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
