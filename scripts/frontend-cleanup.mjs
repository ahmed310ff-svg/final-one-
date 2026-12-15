// One-time frontend cleanup: unify repeated header/footer/cart-drawer markup
// behind placeholders injected by public/maison.js, plus favicon/meta/fonts
// head tags, the checkout div fix, and removal of the duplicated track.js.
import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');

const PAGES = {
  'index.html':        { nav: 'main',    tools: 'full', footer: 'full',    desc: null },
  'collections.html':  { nav: 'main',    tools: 'full', footer: 'full',    desc: 'تصفح مجموعات MAISON NOIR — ملابس وإكسسوارات وقطع منزلية مختارة بعناية، مع توصيل لكل محافظات مصر والدفع عند الاستلام.' },
  'product.html':      { nav: 'main',    tools: 'full', footer: 'full',    desc: 'تفاصيل منتج MAISON NOIR: السعر والمقاسات والألوان والتوافر — اطلب الآن والدفع عند الاستلام.' },
  'story.html':        { nav: 'main',    tools: 'full', footer: 'full',    desc: 'قصة MAISON NOIR وفلسفة الأناقة الهادئة: خامات مختارة بعناية وتفاصيل تُصنع الفرق.' },
  'contact.html':      { nav: 'main',    tools: 'full', footer: 'minimal', desc: 'تواصل مع MAISON NOIR عبر واتساب أو الهاتف لأي استفسار عن الطلبات والمقاسات والشحن.' },
  'orders.html':       { nav: 'account', tools: 'full', footer: 'minimal', desc: 'طلباتك من MAISON NOIR وحالتها الحالية، مع إمكانية التتبع والإلغاء قبل الشحن.' },
  'wishlist.html':     { nav: 'account', tools: 'full', footer: 'minimal', desc: 'قائمة المفضلة الخاصة بك في MAISON NOIR.' },
  'profile.html':      { nav: 'account', tools: 'none', footer: 'none',    desc: 'حسابك وبياناتك وعناوين التوصيل المحفوظة في MAISON NOIR.' },
  'policy.html':       { nav: 'main',    tools: 'none', footer: 'none',    desc: 'سياسات الشحن والاستبدال والخصوصية والشروط والأحكام في MAISON NOIR.' },
  'track.html':        { nav: 'account', tools: 'none', footer: 'minimal', desc: 'تتبع حالة طلبك من MAISON NOIR برقم التتبع ورقم الهاتف المسجل.' },
  'order-success.html':{ nav: 'account', tools: 'none', footer: 'minimal', desc: 'تم استلام طلبك من MAISON NOIR — تابع حالته في أي وقت.' },
  'checkout.html':     { nav: 'account', tools: 'cart', footer: 'none',    desc: 'إتمام طلبك من MAISON NOIR — راجع بيانات التوصيل وملخص الطلب، والدفع عند الاستلام.' },
  'login.html':        { headOnly: true, desc: 'تسجيل الدخول أو إنشاء حساب جديد في MAISON NOIR.' },
};
const DRAWER_PAGES = new Set(['index.html', 'collections.html', 'product.html', 'story.html', 'contact.html', 'orders.html', 'wishlist.html', 'checkout.html']);

const FAVICON = `<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='%230a0a0a'/><text x='32' y='45' font-family='Georgia,serif' font-size='40' fill='%23c9a86c' text-anchor='middle'>M</text></svg>">`;
const FONT_LINKS = `<link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">`;

function findBlockEnd(html, start, tag) {
  const re = new RegExp(`<\\/?${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = start;
  let depth = 0, m;
  while ((m = re.exec(html))) {
    const isClose = m[0].startsWith('</');
    const selfClose = /\/\s*>$/.test(m[0]);
    if (!isClose && !selfClose) depth++;
    else if (isClose) { depth--; if (depth === 0) return m.index + m[0].length; }
  }
  return -1;
}
function replaceBlock(html, needle, tag, replacement) {
  const i = html.indexOf(needle);
  if (i === -1) return html;
  const end = findBlockEnd(html, i, tag);
  if (end === -1) return html;
  return html.slice(0, i) + replacement + html.slice(end);
}

for (const [file, cfg] of Object.entries(PAGES)) {
  const path = join(PUB, file);
  let html = readFileSync(path, 'utf8');

  // --- head: favicon + description (after theme-color meta) ---
  const themeMeta = '<meta name="theme-color" content="#0a0a0a">';
  const hasDesc = html.includes('name="description"');
  const headInsert = '\n  ' + FAVICON + (!hasDesc && cfg.desc ? `\n  <meta name="description" content="${cfg.desc}">` : '');
  if (html.includes(themeMeta) && !html.includes('rel="icon"')) {
    html = html.replace(themeMeta, themeMeta + headInsert);
  }
  // --- head: font <link> tags (replaces CSS @import) ---
  if (!html.includes('fonts.googleapis.com/css2')) {
    html = html.replace('<link rel="stylesheet" href="/maison.css">', FONT_LINKS + '\n  <link rel="stylesheet" href="/maison.css">');
  }
  if (file === 'index.html' && !html.includes('rel="preload"')) {
    html = html.replace('</head>', '  <link rel="preload" as="image" href="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1800&q=85&auto=format&fit=crop">\n</head>');
  }

  if (!cfg.headOnly) {
    // --- topbar placeholder (right after <body>) ---
    html = replaceBlock(html, '<div class="topbar">', 'div', '');
    html = html.replace(/<body[^>]*>/, m => m + '\n<div data-site-topbar></div>');
    // --- header placeholder ---
    html = replaceBlock(html, '<header class="site-header">', 'header', `<div data-site-header="${cfg.nav}-${cfg.tools}"></div>`);
    // --- footer placeholder ---
    if (cfg.footer !== 'none') {
      html = replaceBlock(html, '<footer class="site-footer">', 'footer', `<div data-site-footer="${cfg.footer}"></div>`);
    }
    // --- cart drawer placeholder ---
    if (DRAWER_PAGES.has(file)) {
      const before = html;
      html = replaceBlock(html, '<div class="drawer-backdrop">', 'div', '<div data-site-cart></div>');
      if (html === before) {
        html = html.replace('<script src="/maison.js"></script>', '<div data-site-cart></div>\n<script src="/maison.js"></script>');
      }
    }
  }

  // --- page-specific fixes ---
  if (file === 'checkout.html') {
    html = html.replace('id="err-city"></div>\n\n      <div class="form-group" id="fg-address">',
      'id="err-city"></div>\n      </div>\n\n      <div class="form-group" id="fg-address">');
  }
  if (file === 'collections.html') {
    html = html.replace('<div class="filter-chip active" data-cat="">الكل</div>',
      '<button type="button" class="filter-chip active" data-cat="" aria-pressed="true">الكل</button>');
  }
  if (file === 'track.html') {
    html = html.replace('<script src="/js/track.js"></script>\n', '');
  }

  writeFileSync(path, html, 'utf8');
  console.log('CLEANED', file);
}

const trackJs = join(PUB, 'js', 'track.js');
if (existsSync(trackJs)) { unlinkSync(trackJs); console.log('DELETED public/js/track.js'); }
console.log('DONE');

