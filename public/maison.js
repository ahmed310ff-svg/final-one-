/* ============================================================
   MAISON NOIR — Shared storefront core
   Shell injection, API client, local cart (mn_cart), header auth.
   Backend contract is the only source of truth.
   ============================================================ */
(function injectShell() {
  var TOPBAR = '<div class="topbar">شحن مجاني للطلبات من 1000 ج.م فأكثر · توصيل لكل محافظات مصر</div>';
  var HEART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 21s-7-4.5-7-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2c0 5.5-7 10-7 10z"/></svg>';
  var USER = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>';
  var BAG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';
  var MENU = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  var THEME = '<button type="button" class="tool-btn" data-theme-toggle aria-label="تبديل المظهر" title="تبديل المظهر"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg></button>';
  function tools(kind) {
    var h = '<div class="header-tools">';
    if (kind !== 'none') h += '<a href="/wishlist.html" class="tool-btn" title="المفضلة" aria-label="المفضلة">' + HEART + '</a>';
    h += '<a href="/login.html" class="tool-btn" title="حسابي" aria-label="حسابي">' + USER + '</a>';
    if (kind === 'full' || kind === 'cart') h += '<button type="button" class="tool-btn" data-open-cart title="حقيبة التسوق" aria-label="حقيبة التسوق" aria-haspopup="dialog" aria-expanded="false">' + BAG + '<span class="badge" data-cart-count style="display:none">0</span></button>';
    h += THEME + '</div>';
    return h;
  }
  function headerHtml(variant, activeHref) {
    var parts = (variant || '').split('-');
    var navKind = parts[0], toolsKind = parts[1] || 'full';
    var navLinks = navKind === 'account'
      ? '<a href="/">الرئيسية</a><a href="/collections.html">المجموعات</a><a href="/orders.html">طلباتي</a>'
      : '<a href="/">الرئيسية</a><a href="/collections.html">المجموعات</a><a href="/story.html">قصتنا</a><a href="/contact.html">تواصل</a>';
    navLinks = navLinks.replace('href="' + activeHref + '"', 'href="' + activeHref + '" class="active" aria-current="page"');
    return '<header class="site-header">'
      + '<button type="button" class="mobile-nav-toggle" aria-label="القائمة" aria-expanded="false">' + MENU + '</button>'
      + '<a href="/" class="brand" aria-label="MAISON NOIR">MAISON <span>NOIR</span></a>'
      + '<nav class="nav" aria-label="التنقل الرئيسي">' + navLinks + '</nav>'
      + tools(toolsKind) + '</header>';
  }
  var POLICY_LINKS = '<div class="footer-policy-links"><a href="/policy.html#shipping">الشحن والتوصيل</a><a href="/policy.html#exchange">الاستبدال</a><a href="/policy.html#privacy">الخصوصية</a><a href="/policy.html#terms">الشروط والأحكام</a><a href="/profile.html">حسابي والعناوين</a></div>';
  var FOOTER_FULL = '<footer class="site-footer"><div class="container">'
    + '<div class="footer-grid">'
    + '<div><div class="footer-brand">MAISON <span>NOIR</span></div><p>اختيارات استثنائية لأسلوب حياة أكثر أناقة. تفاصيل مدروسة، جودة نعتز بها، وتجربة تسوّق هادئة.</p></div>'
    + '<div class="footer-col"><h4>تسوق</h4><a href="/collections.html">كل المجموعات</a><a href="/wishlist.html">المفضلة</a><a href="/orders.html">طلباتي</a></div>'
    + '<div class="footer-col"><h4>خدمة العملاء</h4><a href="/track.html">تتبع طلبك</a><a href="/contact.html">تواصل معنا</a><a href="/login.html">حسابي</a></div>'
    + '<div class="footer-col"><h4>الماركة</h4><a href="/story.html">قصتنا</a><a href="/policy.html#shipping">الشحن والتوصيل</a></div>'
    + '</div>' + POLICY_LINKS
    + '<div class="footer-bottom"><span>© 2026 MAISON NOIR. جميع الحقوق محفوظة.</span><span>صُنع بعناية في مصر</span></div>'
    + '</div></footer>';
  var FOOTER_MIN = '<footer class="site-footer"><div class="container">' + POLICY_LINKS
    + '<div class="footer-bottom" style="border:0;padding-top:4px"><span>© 2026 MAISON NOIR</span></div></div></footer>';
  var CART_DRAWER = '<div class="drawer-backdrop"><aside class="cart-drawer" role="dialog" aria-modal="true" aria-label="سلة التسوق">'
    + '<div class="cart-head"><h3>حقيبة التسوق</h3><button type="button" data-close-cart aria-label="إغلاق حقيبة التسوق" class="drawer-close">×</button></div>'
    + '<div class="cart-body"></div>'
    + '<div class="cart-foot"><div class="cart-total"><span>المجموع الفرعي</span><strong data-cart-total>0 ج.م</strong></div>'
    + '<a href="/checkout.html" class="btn btn-gold btn-full">إتمام الطلب</a>'
    + '<button type="button" data-close-cart class="btn btn-outline btn-full" style="margin-top:10px">متابعة التسوق</button></div>'
    + '</aside></div>';
  document.querySelectorAll('[data-site-topbar]').forEach(function (el) { el.outerHTML = TOPBAR; });
  document.querySelectorAll('[data-site-header]').forEach(function (el) {
    var page = location.pathname.split('/').pop() || 'index.html';
    el.outerHTML = headerHtml(el.getAttribute('data-site-header'), '/' + page);
  });
  document.querySelectorAll('[data-site-footer]').forEach(function (el) {
    el.outerHTML = el.getAttribute('data-site-footer') === 'full' ? FOOTER_FULL : FOOTER_MIN;
  });
  document.querySelectorAll('[data-site-cart]').forEach(function (el) { el.outerHTML = CART_DRAWER; });
})();
/* ---------- Theme ---------- */
(function initTheme() {
  var KEY = 'mn-theme';
  function apply(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem(KEY, t); } catch (e) {} }
  try { var s = localStorage.getItem(KEY); if (s === 'dark' || s === 'light') document.documentElement.dataset.theme = s; } catch (e) {}
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (!btn) return;
    apply(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
})();

/* ---------- window.MN (part 1) ---------- */
window.MN = {
  shipping() { return this._shipping ||= fetch('/api/shipping', { cache: 'no-store' }).then(r => r.json()).catch(() => ({ ok: false })); },
  normalizeSearch(s) {
    return String(s || '').normalize('NFKC').toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '').replace(/ـ/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[\s\-_]+/g, ' ').trim();
  },
  normalizeDigits(s) {
    return String(s || '').replace(/[٠-٩۰-۹]/g, d => {
      var ar = '٠١٢٣٤٥٦٧٨٩'.indexOf(d); if (ar !== -1) return String(ar);
      var fa = '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); return fa !== -1 ? String(fa) : d;
    }).replace(/\D/g, '');
  },
  money(n) { return Number(n || 0).toLocaleString('ar-EG') + ' ج.م'; },
  esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  img(p) {
    var u = (p && (p.img || (p.images && p.images[0]))) || '';
    if (typeof u !== 'string') return '';
    u = u.trim();
    return (/^https?:\/\//i.test(u) || u.startsWith('/') || u.startsWith('data:image/')) ? u : '';
  },
  price(p) { return Math.round(Number((p && p.p) || 0) * (100 - Number((p && p.d) || 0)) / 100); },
  async req(path, opts) {
    try {
      var res = await fetch(path, Object.assign({ cache: 'no-store' }, opts || {}));
      var data = null; try { data = await res.json(); } catch (e) {}
      return { status: res.status, ok: res.ok, data: data || {}, networkError: false };
    } catch (e) {
      return { status: 0, ok: false, data: { ok: false, error: 'NETWORK_ERROR' }, networkError: true };
    }
  },
  async products() { var r = await this.req('/api/products'); if (!r.data.ok) throw new Error('PRODUCTS_LOAD_FAILED'); return r.data.products || []; },
  async product(id) {
    var r = await this.req('/api/products/' + encodeURIComponent(id));
    if (!r.data.ok) throw new Error('NOT_FOUND');
    return Object.assign({}, r.data.product || {}, { reviews_list: r.data.reviews || [] });
  },
  async me() {
    if (!this._mePromise) {
      this._mePromise = (async () => {
        try {
          var r = await this.req('/api/me');
          if (!r.ok || !r.data.ok) return null;
          return Object.assign({}, r.data, { user: { id: r.data.id, is_admin: !!r.data.is_admin } });
        } catch (e) { return null; }
      })();
    }
    return this._mePromise;
  },
  clearMeCache() { this._mePromise = null; },
  catLabel(c) { return ({ clothes: 'ملابس', electronics: 'إلكترونيات', acc: 'إكسسوارات', home: 'المنزل' })[String(c || '').toLowerCase()] || c || ''; }
};
/* ---------- window.MN (part 2: cart, toast, cards) ---------- */
MN.cart = {
  key: 'mn_cart',
  get() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch (e) { return []; } },
  set(items) { try { localStorage.setItem(this.key, JSON.stringify(items)); } catch (e) {} window.dispatchEvent(new CustomEvent('mn:cart')); },
  add(item) {
    var items = this.get();
    var idx = items.findIndex(x => String(x.id) === String(item.id) && (x.size || '') === (item.size || '') && (x.color || '') === (item.color || ''));
    if (idx >= 0) items[idx].qty = Math.min(20, (items[idx].qty || 1) + (item.qty || 1));
    else items.push(Object.assign({}, item, { qty: Math.max(1, Math.min(20, item.qty || 1)) }));
    this.set(items.slice(0, 20));
  },
  remove(id, size, color) { this.set(this.get().filter(x => !(String(x.id) === String(id) && (x.size || '') === (size || '') && (x.color || '') === (color || '')))); },
  updateQty(id, size, color, qty) {
    var items = this.get(); var it = items.find(x => String(x.id) === String(id) && (x.size || '') === (size || '') && (x.color || '') === (color || ''));
    if (it) { it.qty = Math.max(1, Math.min(20, qty)); this.set(items); }
  },
  count() { return this.get().reduce((s, x) => s + (x.qty || 1), 0); },
  total() { return this.get().reduce((s, x) => s + (x.price || 0) * (x.qty || 1), 0); },
  clear() { this.set([]); }
};
MN.toast = function (msg, isError) {
  var el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.setAttribute('role', isError ? 'alert' : 'status');
  el.setAttribute('aria-live', isError ? 'assertive' : 'polite');
  el.textContent = msg; el.classList.toggle('error', !!isError); el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3000);
};
try {
  var flashMessage = sessionStorage.getItem('mn_flash_message');
  if (flashMessage) {
    sessionStorage.removeItem('mn_flash_message');
    setTimeout(() => MN.toast(flashMessage), 0);
  }
} catch (e) {}
/* Customer service: single source of truth for every storefront page */
MN.support = { phone: '01064305933', wa: '201064305933' };
MN.supportLink = function (topic) {
  var h1 = document.querySelector('.pdp h1');
  var msg = 'مرحبًا MAISON NOIR، ' + (topic || (h1 ? 'عندي استفسار بخصوص: ' + h1.textContent.trim() + '\n' + location.href : 'محتاج مساعدة من خدمة العملاء'));
  return 'https://wa.me/' + MN.support.wa + '?text=' + encodeURIComponent(msg);
};
MN.productCard = function (p) {
  var price = MN.price(p); var img = MN.img(p);
  var old = Number(p.d) > 0 ? '<span class="old">' + MN.money(p.p) + '</span>' : '';
  var save = Number(p.d) > 0 ? '<span class="badge-save">وفّر ' + Number(p.d) + '%</span>' : '';
  var quick = Number(p.stock || 0) > 0 ? '<span class="quick"><button type="button" class="quick-add-btn" data-quick-add="' + MN.esc(p.id) + '" aria-label="إضافة سريعة للسلة">إضافة سريعة</button></span>' : '';
  var rating = Number(p.rating) > 0 ? '<div class="card-rating"><span aria-hidden="true">★</span> ' + Number(p.rating).toFixed(1) + ' <small>(' + Number(p.reviews || 0) + ')</small></div>' : '';
  return '<article class="product-card reveal" data-product-id="' + MN.esc(p.id) + '">'
    + '<a href="/product.html?id=' + encodeURIComponent(p.id) + '" class="thumb" aria-label="' + MN.esc(p.ar || p.en || 'منتج') + '">'
    + (img ? '<img src="' + MN.esc(img) + '" alt="' + MN.esc(p.ar || p.en || '') + '" loading="lazy">' : '<span class="thumb-ph">✧</span>')
    + save + quick + '</a>'
    + '<div class="meta">'
    + (p.c ? '<div class="cat">' + MN.esc(MN.catLabel(p.c)) + '</div>' : '')
    + '<a href="/product.html?id=' + encodeURIComponent(p.id) + '" class="name">' + MN.esc(p.ar || p.en || 'منتج') + '</a>'
    + '<div class="price">' + MN.money(price) + old + '</div>' + rating
    + '</div></article>';
};
/* ---------- Cart drawer ---------- */
function updateCartBadge() {
  var n = MN.cart.count();
  document.querySelectorAll('[data-cart-count]').forEach(function (el) { el.textContent = n; el.style.display = n ? '' : 'none'; });
}
MN.animateBag = function (source, done) {
  var target = document.querySelector('[data-open-cart]');
  if (!source || !target || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
    if (typeof done === 'function') done();
    return;
  }
  var a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
  var item = document.createElement('span');
  item.className = 'bag-flight'; item.setAttribute('aria-hidden', 'true');
  item.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';
  item.style.left = (a.left + a.width / 2 - 21) + 'px';
  item.style.top = (a.top + a.height / 2 - 21) + 'px';
  document.body.appendChild(item);
  var dx = b.left + b.width / 2 - (a.left + a.width / 2);
  var dy = b.top + b.height / 2 - (a.top + a.height / 2);
  var animation = item.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: 'translate(' + (dx * .58) + 'px,' + (dy * .48 - 28) + 'px) scale(.82)', opacity: 1, offset: .58 },
    { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.25)', opacity: .15 }
  ], { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' });
  animation.onfinish = function () { item.remove(); if (typeof done === 'function') done(); };
  animation.oncancel = function () { item.remove(); if (typeof done === 'function') done(); };
};
var _cartReturnFocus = null;
function openCart() {
  var bd = document.querySelector('.drawer-backdrop'); if (!bd) return;
  _cartReturnFocus = document.activeElement;
  bd.classList.add('open');
  document.querySelectorAll('[data-open-cart]').forEach(function (el) { el.setAttribute('aria-expanded', 'true'); });
  renderCartDrawer();
  var c = bd.querySelector('[data-close-cart]'); if (c) c.focus();
}
function closeCart() {
  var bd = document.querySelector('.drawer-backdrop');
  if (!bd || !bd.classList.contains('open')) return;
  bd.classList.remove('open');
  document.querySelectorAll('[data-open-cart]').forEach(function (el) { el.setAttribute('aria-expanded', 'false'); });
  if (_cartReturnFocus && _cartReturnFocus.focus) _cartReturnFocus.focus();
  _cartReturnFocus = null;
}
function renderCartDrawer() {
  var body = document.querySelector('.cart-body'); var totalEl = document.querySelector('[data-cart-total]');
  if (!body) return;
  var items = MN.cart.get(); var subtotal = MN.cart.total();
  var meta = window.__MN_FREE_SHIPPING__ || { free_over: 1000 };
  var freeOver = Number(meta.free_over || 1000);
  var remaining = Math.max(0, freeOver - subtotal);
  var progress = freeOver > 0 ? Math.min(100, Math.round((subtotal / freeOver) * 100)) : 100;
  var shipHtml = items.length ? '<div class="free-shipping" role="status" aria-live="polite"><p>'
    + (remaining > 0 ? 'أضف <strong>' + MN.money(remaining) + '</strong> لتحصل على شحن مجاني' : 'مبروك! حصلت على شحن مجاني لهذا الطلب')
    + '</p><div class="free-shipping-track" aria-hidden="true"><div class="free-shipping-fill" style="width:' + progress + '%"></div></div></div>' : '';
  if (!items.length) {
    body.innerHTML = '<div class="cart-empty"><p>سلتك فارغة حاليًا</p><a href="/collections.html" class="btn btn-outline btn-sm" style="margin-top:16px">تصفح المجموعات</a></div>';
  } else {
    body.innerHTML = shipHtml + items.map(function (it) {
      var variant = [it.color, it.size].filter(Boolean).map(MN.esc).join(' · ');
      return '<div class="cart-item">'
        + '<img src="' + MN.esc(it.img || '') + '" alt="" loading="lazy">'
        + '<div class="info"><h4>' + MN.esc(it.name || '') + '</h4>'
        + (variant ? '<p class="variant">' + variant + '</p>' : '')
        + '<span class="qty"><button type="button" data-qty-minus="' + MN.esc(it.id) + '" data-size="' + MN.esc(it.size || '') + '" data-color="' + MN.esc(it.color || '') + '" aria-label="إنقاص الكمية">−</button><span>' + (it.qty || 1) + '</span><button type="button" data-qty-plus="' + MN.esc(it.id) + '" data-size="' + MN.esc(it.size || '') + '" data-color="' + MN.esc(it.color || '') + '" aria-label="زيادة الكمية">+</button></span>'
        + '<button type="button" class="remove" data-remove="' + MN.esc(it.id) + '" data-size="' + MN.esc(it.size || '') + '" data-color="' + MN.esc(it.color || '') + '">إزالة</button>'
        + '</div><div class="line-total">' + MN.money((it.price || 0) * (it.qty || 1)) + '</div></div>';
    }).join('');
  }
  if (totalEl) totalEl.textContent = MN.money(subtotal);
  body.querySelectorAll('[data-qty-minus]').forEach(function (btn) {
    btn.onclick = function () {
      var it = MN.cart.get().find(function (x) { return String(x.id) === btn.dataset.qtyMinus && (x.size || '') === btn.dataset.size && (x.color || '') === btn.dataset.color; });
      if (it && it.qty > 1) MN.cart.updateQty(it.id, it.size, it.color, it.qty - 1); else MN.cart.remove(btn.dataset.qtyMinus, btn.dataset.size, btn.dataset.color);
      renderCartDrawer(); updateCartBadge();
    };
  });
  body.querySelectorAll('[data-qty-plus]').forEach(function (btn) {
    btn.onclick = function () {
      var it = MN.cart.get().find(function (x) { return String(x.id) === btn.dataset.qtyPlus && (x.size || '') === btn.dataset.size && (x.color || '') === btn.dataset.color; });
      if (it) { if (it.qty >= 20) { MN.toast('الحد الأقصى 20 قطعة من المنتج الواحد', true); return; } MN.cart.updateQty(it.id, it.size, it.color, it.qty + 1); }
      renderCartDrawer(); updateCartBadge();
    };
  });
  body.querySelectorAll('[data-remove]').forEach(function (btn) {
    btn.onclick = function () { MN.cart.remove(btn.dataset.remove, btn.dataset.size, btn.dataset.color); renderCartDrawer(); updateCartBadge(); };
  });
}
document.addEventListener('keydown', function (e) {
  var bd = document.querySelector('.drawer-backdrop');
  if (!bd || !bd.classList.contains('open')) return;
  if (e.key === 'Escape') { closeCart(); return; }
  if (e.key === 'Tab') {
    var f = [...bd.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])')].filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});
document.addEventListener('DOMContentLoaded', function () {
  updateCartBadge();
  window.addEventListener('mn:cart', updateCartBadge);
  var bd = document.querySelector('.drawer-backdrop');
  document.querySelectorAll('[data-open-cart]').forEach(function (el) { el.addEventListener('click', function (e) { e.preventDefault(); openCart(); }); });
  document.querySelectorAll('[data-close-cart]').forEach(function (el) { el.addEventListener('click', closeCart); });
  if (bd) bd.addEventListener('click', function (e) { if (e.target === bd) closeCart(); });
  var header = document.querySelector('.site-header');
  if (header) window.addEventListener('scroll', function () { header.classList.toggle('scrolled', window.scrollY > 8); }, { passive: true });
  var toggle = document.querySelector('.mobile-nav-toggle'); var nav = document.querySelector('.site-header .nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () { var open = nav.classList.toggle('nav-open'); toggle.setAttribute('aria-expanded', String(open)); });
    nav.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('nav-open'); toggle.setAttribute('aria-expanded', 'false'); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { nav.classList.remove('nav-open'); toggle.setAttribute('aria-expanded', 'false'); } });
  }
});

/* ---------- Header auth state + logout ---------- */
document.addEventListener('DOMContentLoaded', async function () {
  var me = await MN.me(); if (!me || !me.ok) return;
  document.querySelectorAll('a[href="/login.html"]').forEach(function (a) { a.href = '/profile.html'; a.setAttribute('aria-label', 'حسابي'); a.title = 'حسابي'; });
  if (me.user && me.user.is_admin) {
    document.querySelectorAll('.site-header .nav').forEach(function (nav) {
      if (!nav.querySelector('[data-admin-dashboard]')) {
        var link = document.createElement('a'); link.href = '/admin.html'; link.className = 'admin-nav-link'; link.setAttribute('data-admin-dashboard', ''); link.textContent = 'لوحة الأدمن'; link.setAttribute('aria-label', 'فتح لوحة تحكم الإدارة'); nav.appendChild(link);
      }
    });
    document.querySelectorAll('.site-header .header-tools').forEach(function (tools) {
      if (!tools.querySelector('[data-admin-dashboard]')) {
        var l2 = document.createElement('a'); l2.href = '/admin.html'; l2.className = 'tool-btn admin-header-link'; l2.setAttribute('data-admin-dashboard', ''); l2.title = 'لوحة الأدمن'; l2.setAttribute('aria-label', 'لوحة الأدمن'); l2.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/></svg>'; tools.appendChild(l2);
      }
    });
  }

    document.querySelectorAll('.site-header .header-tools').forEach(function (tools) {
      if (!tools.querySelector('[data-logout]')) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'tool-btn header-logout';
        b.setAttribute('data-logout', '');
        b.textContent = 'خروج';
        b.setAttribute('aria-label', 'تسجيل الخروج');
        b.title = 'تسجيل الخروج';
        tools.appendChild(b);
      }
    });


});
document.addEventListener('click', async function (event) {
  var button = event.target.closest && event.target.closest('[data-logout]');
  if (!button || button.dataset.busy === 'true') return;
  if (!window.confirm('هل تريد تسجيل الخروج من حسابك؟')) return;
  button.dataset.busy = 'true'; button.disabled = true;
  var original = button.textContent; button.textContent = 'جارٍ الخروج...';
  try {
    var r = await fetch('/api/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
    if (!r.ok) throw new Error('LOGOUT_FAILED');
    window.location.replace('/');
  } catch (e) {
    button.disabled = false; button.dataset.busy = 'false'; button.textContent = original;
    MN.toast('تعذر تسجيل الخروج. حاول مرة أخرى.', true);
  }
});
/* ---------- Free-shipping sync + retry + abandoned cart sync ---------- */
document.addEventListener('DOMContentLoaded', function () {
  MN.shipping().then(function (cfg) {
    if (!cfg || !cfg.ok) return;
    window.__MN_FREE_SHIPPING__ = cfg;
    document.querySelectorAll('.topbar').forEach(function (el) { el.textContent = 'شحن مجاني للطلبات من ' + Number(cfg.free_over || 1000).toLocaleString('ar-EG') + ' ج.م فأكثر'; });
    var bd = document.querySelector('.drawer-backdrop');
    if (bd && bd.classList.contains('open')) renderCartDrawer();
  }).catch(function () {});
});
document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-retry]')) location.reload(); });
(function abandonedSync() {
  var timer = null, signedIn = false, syncing = false;
  function sync() {
    if (!signedIn || syncing) return;
    syncing = true;
    fetch('/api/abandoned-cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: MN.cart.get() }) })
      .catch(function () {}).finally(function () { syncing = false; });
  }
  /* Session is known only once /api/me resolves; sync runs only for signed-in visitors. */
  document.addEventListener('DOMContentLoaded', function () {
    MN.me().then(function (me) { if (me && me.ok) signedIn = true; }).catch(function () {});
  });
  window.addEventListener('mn:cart', function () { if (!signedIn) return; clearTimeout(timer); timer = setTimeout(sync, 650); });
})();

/* ---------- Reveal + recently viewed ---------- */
(function luxury() {
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function initReveal(scope) {
    var els = (scope || document).querySelectorAll('.reveal:not(.is-visible)');
    if (!els.length) return;
    if (REDUCED || !('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-visible'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }
  var RECENT_KEY = 'mn_recently_viewed';
  function readRecent() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) { return []; } }
  function writeRecent(items) { try { localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, 8))); } catch (e) {} }
  function rememberProduct(product) {
    if (!product || product.id == null) return;
    var rest = readRecent().filter(function (x) { return String(x.id) !== String(product.id); });
    writeRecent([Object.assign({}, product), ...rest]);
  }
  function renderRecentlyViewed() {
    var section = document.querySelector('[data-recently-viewed]');
    var rail = section ? section.querySelector('[data-recently-rail]') : null;
    if (!section || !rail) return;
    var items = readRecent().filter(function (x) { return x && x.id != null; });
    if (!items.length) { section.classList.remove('has-items'); rail.innerHTML = ''; return; }
    section.classList.add('has-items');
    rail.innerHTML = items.map(function (p) { return MN.productCard(p); }).join('');
    initReveal(section);
  }
  window.MN.rememberProduct = rememberProduct;
  window.MN.initLuxuryReveal = initReveal;
  document.addEventListener('DOMContentLoaded', function () {
    initReveal(); renderRecentlyViewed();
    document.querySelectorAll('.product-card').forEach(function (c) { c.classList.remove('reveal'); });
    if ('MutationObserver' in window) {
      var mo = new MutationObserver(function () { initReveal(); });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  });
})();
/* ---------- Quick Add modal (part 1) ---------- */
(function quickAdd() {
  var cache = null, promise = null, returnFocus = null, overlay = null;
  function colorEntries(c) { return Object.entries(c.sizes || {}).filter(function (e) { return String(e[0]).trim(); }); }
  function colorAvailable(c) { return Number(c.stock || 0) > 0; }
  function loadProducts() {
    if (cache) return Promise.resolve(cache);
    if (!promise) promise = MN.products().then(function (l) { cache = l; return l; }).catch(function (err) { promise = null; throw err; });
    return promise;
  }
  function closeQuick() {
    if (!overlay) return;
    overlay.remove(); overlay = null;
    document.removeEventListener('keydown', keydown, true);
    if (returnFocus && returnFocus.focus) returnFocus.focus();
    returnFocus = null;
  }
  function keydown(e) {
    if (!overlay) return;
    if (e.key === 'Escape') { closeQuick(); return; }
    if (e.key === 'Tab') {
      var f = [...overlay.querySelectorAll('button:not([disabled]), a[href]')].filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }
  async function openQuickAdd(productId, trigger) {
    returnFocus = trigger && trigger.focus ? trigger : document.activeElement;
    var group = null;
    try {
      var list = await loadProducts();
      group = list.find(function (p) { return String(p.id) === String(productId); }) || null;
    } catch (e) { group = null; }
    if (!group || !group.colors || !group.colors.length) {
      try { group = await MN.product(productId); } catch (e2) { group = null; }
    }
    if (!group || !group.colors || !group.colors.length) { MN.toast('تعذر تحميل المنتج للإضافة السريعة', true); return; }
    var colors = group.colors;
    var selected = colors.find(function (c) { return String(c.id) === String(productId); }) || colors.find(colorAvailable) || colors[0];
    var selectedSize = '';
    var el = document.createElement('div');
    el.className = 'quick-modal-backdrop';
    el.innerHTML = '<section class="quick-modal" role="dialog" aria-modal="true" aria-labelledby="quickTitle">'
      + '<div class="quick-modal-head"><div><span class="eyebrow">إضافة سريعة</span><h2 id="quickTitle"></h2></div>'
      + '<button type="button" class="quick-close" data-quick-close aria-label="إغلاق الإضافة السريعة">×</button></div>'
      + '<img class="main" alt=""><div class="quick-body"></div></section>';
    document.body.appendChild(el); overlay = el;
    el.querySelector('[data-quick-close]').onclick = closeQuick;
    el.addEventListener('click', function (e) { if (e.target === el) closeQuick(); });
    document.addEventListener('keydown', keydown, true);
    function renderQuick() {
      var sizes = colorEntries(selected);
      if (!sizes.some(function (s) { return s[0] === selectedSize && Number(s[1]) > 0; })) {
        var firstIn = sizes.find(function (s) { return Number(s[1]) > 0; });
        selectedSize = firstIn ? firstIn[0] : '';
      }
      var price = Math.round(Number(selected.p || 0) * (100 - Number(selected.d || 0)) / 100);
      var imgs = (Array.isArray(selected.images) && selected.images.length ? selected.images : [selected.img]).filter(Boolean);
      el.querySelector('#quickTitle').textContent = group.ar || group.en || 'منتج';
      var mainImg = el.querySelector('img.main');
      mainImg.src = imgs[0] || ''; mainImg.alt = group.ar || group.en || ''; mainImg.style.display = imgs[0] ? '' : 'none';
      var colorsHtml = colors.length > 1
        ? '<div class="option-group"><span class="option-label">اللون: <b>' + MN.esc(selected.name || '') + '</b></span><div class="quick-options">'
          + colors.map(function (c) { return '<button type="button" class="size-btn ' + (String(c.id) === String(selected.id) ? 'active' : '') + '" data-quick-color="' + MN.esc(c.id) + '" ' + (!colorAvailable(c) ? 'disabled' : '') + '>' + MN.esc(c.name || 'لون') + '</button>'; }).join('')
          + '</div></div>' : '';
      var sizesHtml = sizes.length
        ? '<div class="option-group"><span class="option-label">المقاس</span><div class="quick-options">'
          + sizes.map(function (s) { return '<button type="button" class="size-btn ' + (s[0] === selectedSize ? 'active' : '') + '" data-quick-size="' + MN.esc(s[0]) + '" ' + (Number(s[1]) <= 0 ? 'disabled' : '') + '>' + MN.esc(s[0]) + '</button>'; }).join('')
          + '</div></div>'
        : '<p class="stock-hint ' + (colorAvailable(selected) ? 'in' : '') + '">' + (colorAvailable(selected) ? 'متاح للإضافة فورًا' : 'نفدت هذه القطعة حاليًا') + '</p>';
      el.querySelector('.quick-body').innerHTML = colorsHtml + sizesHtml
        + '<button type="button" class="btn btn-gold btn-full" data-quick-confirm ' + (!colorAvailable(selected) ? 'disabled' : '') + '>' + (colorAvailable(selected) ? 'أضف إلى السلة' : 'غير متاح حاليًا') + '</button>'
        + '<a class="btn btn-outline btn-full" style="margin-top:10px" href="/product.html?id=' + encodeURIComponent(selected.id) + '">عرض التفاصيل الكاملة</a>';
      el.querySelectorAll('[data-quick-color]').forEach(function (btn) {
        btn.onclick = function () { selected = colors.find(function (c) { return String(c.id) === btn.dataset.quickColor; }) || selected; selectedSize = ''; renderQuick(); };
      });
      el.querySelectorAll('[data-quick-size]').forEach(function (btn) {
        btn.onclick = function () { selectedSize = btn.dataset.quickSize; el.querySelectorAll('[data-quick-size]').forEach(function (x) { x.classList.toggle('active', x === btn); }); };
      });
      var confirmBtn = el.querySelector('[data-quick-confirm]');
      if (confirmBtn) confirmBtn.onclick = function () {
        if (!colorAvailable(selected)) { MN.toast('هذا اللون غير متاح حاليًا', true); return; }
        if (sizes.length && !selectedSize) { MN.toast('اختر المقاس أولًا', true); return; }
        MN.cart.add({ id: selected.id, name: group.ar || group.en || 'منتج', price: price, img: imgs[0] || '', size: selectedSize, color: selected.name || '', qty: 1 });
        updateCartBadge(); MN.toast('تمت الإضافة إلى السلة');
        MN.animateBag(confirmBtn, closeQuick);
      };
    }
    renderQuick();
    var first = el.querySelector('[data-quick-close]'); if (first) first.focus();
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-quick-add]');
    if (!btn) return;
    e.preventDefault();
    openQuickAdd(btn.dataset.quickAdd, btn);
  });
})();




/* ============================================================
   Cinematic layer: progress, parallax, tilt, magnetic buttons,
   split-text, counters, dust particles, cursor ring, page fade.
   Everything degrades to static content under reduced motion.
   ============================================================ */
(function cinematic() {
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var raf = window.requestAnimationFrame.bind(window);

  /* Scroll progress bar */
  var bar = document.createElement('div'); bar.className = 'scroll-progress'; bar.setAttribute('aria-hidden', 'true');
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(bar); });

  /* Split heading into line masks (Arabic joins, so lines only, never letters) */
  MN.split = function (el) {
    if (!el || el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    var n = 0;
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map(function (h) { return '<span class="line">' + h + '</span>'; }).join('');
    el.querySelectorAll('.line').forEach(function (line) {
      var walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT), nodes = [], t;
      while ((t = walker.nextNode())) nodes.push(t);
      nodes.forEach(function (node) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (tok) {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(' ')); return; }
          var w = document.createElement('span'); w.className = 'w'; w.style.setProperty('--i', n++); w.textContent = tok; frag.appendChild(w);
        });
        node.parentNode.replaceChild(frag, node);
      });
    });
  };
  MN.splitIn = function (el) { if (!el) return; MN.split(el); raf(function () { raf(function () { el.classList.add('is-split-in'); }); }); };

  /* Dust: slow golden specks drifting through the stage light */
  MN.dust = function (canvas) {
    if (!canvas || REDUCED || !canvas.getContext) return;
    var ctx = canvas.getContext('2d'), W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), P = [], running = true;
    function size() { var r = canvas.getBoundingClientRect(); W = r.width; H = r.height; canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function make(initial) { return { x: Math.random() * W, y: initial ? Math.random() * H : H + 10, r: .4 + Math.random() * 1.6, v: .12 + Math.random() * .35, d: (Math.random() - .5) * .25, a: .15 + Math.random() * .55, t: Math.random() * 6.28 }; }
    size(); var n = Math.round(Math.min(70, Math.max(24, W / 24))); for (var i = 0; i < n; i++) P.push(make(true));
    window.addEventListener('resize', size);
    new IntersectionObserver(function (en) { running = en[0].isIntersecting; if (running) frame(); }).observe(canvas);
    function frame() {
      if (!running || !canvas.offsetParent && getComputedStyle(canvas).position !== 'fixed') return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < P.length; i++) {
        var p = P[i]; p.t += .02; p.y -= p.v; p.x += p.d + Math.sin(p.t) * .15;
        if (p.y < -10) P[i] = p = make(false);
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        var a = p.a * (.6 + .4 * Math.sin(p.t * 2));
        g.addColorStop(0, 'rgba(255,226,160,' + a + ')'); g.addColorStop(1, 'rgba(255,226,160,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 6.283); ctx.fill();
      }
      raf(frame);
    }
    frame();
  };

  document.addEventListener('DOMContentLoaded', function () {
    var hero = document.querySelector('[data-hero]');

    /* Hero: split headline after the intro has gone, dust, mouse parallax + glow */
    if (hero) {
      var h1 = hero.querySelector('h1[data-split]');
      var start = function () { MN.splitIn(h1); };
      if (document.body.classList.contains('runway-locked')) {
        var mo = new MutationObserver(function () { if (!document.body.classList.contains('runway-locked')) { mo.disconnect(); setTimeout(start, 250); } });
        mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      } else start();
      MN.dust(hero.querySelector('[data-dust]'));
      var photo = hero.querySelector('.hero-photo'), glow = hero.querySelector('[data-glow]');
      if (FINE && !REDUCED) {
        hero.addEventListener('pointermove', function (e) {
          var r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          MN.look.tx = (x - .5) * 2; MN.look.ty = (y - .5) * 2;
          glow.style.setProperty('--gx', e.clientX - r.left + 'px'); glow.style.setProperty('--gy', e.clientY - r.top + 'px');
        });
      }
    }

    /* Counters */
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var to = Number(el.dataset.count); if (!to || REDUCED) return;
      var io = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return; io.disconnect();
        var t0 = performance.now();
        (function tick(t) { var k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) raf(tick); })(t0);
      }); io.observe(el);
    });

    /* Parallax (scroll) + progress + header state, one rAF-throttled handler */
    var par = [].slice.call(document.querySelectorAll('[data-parallax]')), ticking = false;
    function onScroll() {
      if (ticking) return; ticking = true;
      raf(function () {
        ticking = false;
        var doc = document.documentElement, max = doc.scrollHeight - innerHeight;
        bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max) : 0);
        if (REDUCED) return;
        par.forEach(function (el) {
          var k = parseFloat(el.dataset.parallax) || .1, host = el.parentElement.getBoundingClientRect();
          if (host.bottom < -100 || host.top > innerHeight + 100) return;
          if (el.classList.contains('hero-photo')) { el.style.setProperty('--sy', scrollY * k); el.parentElement.style.setProperty('--hp', Math.min(1, Math.max(0, scrollY / (host.height * .9)))); }
          else el.style.setProperty('--py', (host.top + host.height / 2 - innerHeight / 2) * -k);
        });
      });
    }
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();

    /* Stagger reveals inside grids/rails */
    function stagger() {
      document.querySelectorAll('.product-grid,.recently-rail').forEach(function (g) {
        [].forEach.call(g.children, function (c, i) { if (c.classList.contains('reveal') && !c.style.getPropertyValue('--rd')) c.style.setProperty('--rd', (i % 4) * .09 + 's'); });
      });
    }
    stagger(); new MutationObserver(function () { stagger(); }).observe(document.body, { childList: true, subtree: true });

    if (!FINE || REDUCED) return;

    /* Card tilt with light glare */
    var tilted = null;
    document.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('.product-card');
      if (tilted && tilted !== c) { tilted.classList.remove('is-tilting'); tilted.style.transform = ''; tilted = null; }
      if (!c) return;
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.classList.add('is-tilting'); tilted = c;
      c.style.setProperty('--gx', x * 100 + '%'); c.style.setProperty('--gy', y * 100 + '%');
      c.style.transform = 'perspective(900px) rotateX(' + ((.5 - y) * 6) + 'deg) rotateY(' + ((x - .5) * 7) + 'deg) translateY(-4px)';
    }, { passive: true });
    document.addEventListener('pointerleave', function () { if (tilted) { tilted.classList.remove('is-tilting'); tilted.style.transform = ''; tilted = null; } });

    /* Magnetic buttons */
    document.addEventListener('pointermove', function (e) {
      var b = e.target.closest && e.target.closest('[data-magnetic]');
      document.querySelectorAll('[data-magnetic].is-mag').forEach(function (x) { if (x !== b) { x.classList.remove('is-mag'); x.style.transform = ''; } });
      if (!b) return;
      var r = b.getBoundingClientRect();
      b.classList.add('is-mag');
      b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .18) + 'px,' + ((e.clientY - r.top - r.height / 2) * .28) + 'px)';
    }, { passive: true });

    /* Cursor ring */
    var ring = document.createElement('div'); ring.className = 'cursor-glow'; ring.setAttribute('aria-hidden', 'true'); document.body.appendChild(ring);
    var tx = 0, ty = 0, cx = 0, cy = 0, moving = false;
    document.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY; ring.classList.add('on');
      ring.classList.toggle('big', !!(e.target.closest && e.target.closest('a,button,.product-card,[data-magnetic]')));
      if (!moving) { moving = true; raf(loop); }
    }, { passive: true });
    document.addEventListener('pointerleave', function () { ring.classList.remove('on'); });
    function loop() {
      cx += (tx - cx) * .2; cy += (ty - cy) * .2;
      ring.style.transform = 'translate(' + cx + 'px,' + cy + 'px)';
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > .3) raf(loop); else moving = false;
    }
  });

  /* Soft page-leave fade for same-site navigation */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || REDUCED || 'onpageswap' in window) return;
    var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    e.preventDefault(); document.body.classList.add('page-leaving');
    setTimeout(function () { location.href = u.href; }, 200);
  });
  addEventListener('pageshow', function () { document.body.classList.remove('page-leaving'); });
})();

/* ============================================================
   Phase 2: look state + gyro, WebGL hero, optional video, pinned
   lookbook, view-transition hooks, liquid hover, blur-up, sound,
   confetti + curtain call.
   ============================================================ */
(function cinematic2() {
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var COARSE = matchMedia('(pointer:coarse)').matches;
  var SAVE = navigator.connection && navigator.connection.saveData;
  var raf = window.requestAnimationFrame.bind(window);
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var look = MN.look = { x: 0, y: 0, tx: 0, ty: 0 };

  /* ---- View Transitions: morph the tapped card image into the product page ---- */
  var vtThumb = null;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.product-card a[href*="product.html"]');
    if (!a) return;
    vtThumb = a.closest('.product-card').querySelector('.thumb');
    var im = vtThumb && vtThumb.querySelector('img');
    try { if (im && im.currentSrc) sessionStorage.setItem('mn_vt_img', im.currentSrc); } catch (x) {}
  }, true);
  addEventListener('pageswap', function () { if (vtThumb) vtThumb.style.viewTransitionName = 'product-img'; });
  (function ghost() {
    var el = document.querySelector('.pdp-main-img.skeleton'), src = '';
    try { src = sessionStorage.getItem('mn_vt_img') || ''; sessionStorage.removeItem('mn_vt_img'); } catch (x) {}
    if (el && /^(https?:\/\/|\/)/.test(src) && 'onpagereveal' in window) { el.classList.add('vt-ghost'); el.style.backgroundImage = 'url("' + src.replace(/"/g, '%22') + '")'; }
  })();

  /* ---- Blur-up for product images ---- */
  function loaded(e) { var i = e.target; if (i && i.tagName === 'IMG' && i.closest && i.closest('.thumb')) i.classList.add('is-loaded'); }
  document.addEventListener('load', loaded, true); document.addEventListener('error', loaded, true);

  /* ---- Sound (synthesised, off by default) ---- */
  var snd = MN.sound = (function () {
    var ctx, master, sfx, ambient = false, on = false;
    try { on = localStorage.getItem('mn-sound') === '1'; } catch (e) {}
    function ensure() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      sfx = ctx.createGain(); sfx.gain.value = .45; sfx.connect(ctx.destination); return ctx;
    }
    function startAmbient() {
      if (ambient || !ensure()) return; ambient = true;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.connect(master);
      [55, 82.41, 110.5, 164.8].forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 6;
        g.gain.value = [.5, .35, .2, .1][i]; o.connect(g); g.connect(lp); o.start();
      });
      var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .08; lg.gain.value = 140; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    }
    function fade(v) { if (!ctx) return; var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(v, t + 1.4); }
    function paint() { document.querySelectorAll('.sound-btn').forEach(function (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'إيقاف الصوت' : 'تشغيل أجواء العرض'); }); }
    function arm() { if (!on || !ensure()) return; ctx.resume(); startAmbient(); fade(.09); }
    var api = {
      toggle: function () { on = !on; try { localStorage.setItem('mn-sound', on ? '1' : '0'); } catch (e) {} if (on) { arm(); api.chime(); } else fade(0); paint(); },
      whoosh: function () {
        if (!on || !ensure()) return; ctx.resume();
        var len = ctx.sampleRate * 2.4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
        var src = ctx.createBufferSource(); src.buffer = buf;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .9; var t = ctx.currentTime;
        bp.frequency.setValueAtTime(180, t); bp.frequency.exponentialRampToValueAtTime(1800, t + 1.1); bp.frequency.exponentialRampToValueAtTime(260, t + 2.3);
        var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.8, t + .9); g.gain.linearRampToValueAtTime(0, t + 2.4);
        src.connect(bp); bp.connect(g); g.connect(sfx); src.start();
      },
      chime: function () {
        if (!on || !ensure()) return; ctx.resume(); var t = ctx.currentTime;
        [1318.5, 1975.5, 2637].forEach(function (f, i) {
          var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22 / (i + 1), t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4);
          o.connect(g); g.connect(sfx); o.start(t); o.stop(t + 1.5);
        });
      },
      isOn: function () { return on; }, paint: paint
    };
    ['pointerdown', 'keydown'].forEach(function (ev) { addEventListener(ev, function once() { removeEventListener(ev, once, true); arm(); }, true); });
    return api;
  })();
  var lastCount = null;
  addEventListener('mn:cart', function () { var n = MN.cart.count(); if (lastCount !== null && n > lastCount) snd.chime(); lastCount = n; });

  document.addEventListener('DOMContentLoaded', function () {
    lastCount = MN.cart.count();
    /* sound button on every storefront page */
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sound-btn';
    btn.innerHTML = '<span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
    btn.addEventListener('click', function (e) { e.stopPropagation(); snd.toggle(); });
    document.body.appendChild(btn); snd.paint();

    /* liquid ripple on card image hover (SVG displacement, ~0.7s) */
    if (FINE && !REDUCED) {
      var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute';
      svg.innerHTML = '<filter id="mn-liquid" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.018" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="0" id="mn-liq-map"/></filter>';
      document.body.appendChild(svg);
      var map = svg.querySelector('#mn-liq-map'), busy = null;
      document.addEventListener('pointerover', function (e) {
        var t = e.target.closest && e.target.closest('.product-card .thumb'); if (!t || t === busy || t.contains(e.relatedTarget)) return;
        var im = t.querySelector('img'); if (!im) return; busy = t; var t0 = performance.now();
        im.style.filter = 'url(#mn-liquid)';
        (function step(now) {
          var k = Math.min(1, (now - t0) / 750); map.setAttribute('scale', String(34 * Math.pow(1 - k, 2) * Math.sin(k * 3.1416 * 1.2 + .3)));
          if (k < 1) raf(step); else { im.style.filter = ''; map.setAttribute('scale', '0'); setTimeout(function () { busy = null; }, 200); }
        })(t0);
      });
    }

    /* ---- Pinned horizontal lookbook ---- */
    var lb = document.querySelector('[data-lookbook]');
    if (lb && !REDUCED) {
      var track = lb.querySelector('[data-look-track]'), bar = lb.querySelector('[data-look-bar]'), nEl = lb.querySelector('[data-look-n]'), lt = false;
      var lbUpdate = function () {
        lt = false; var r = lb.getBoundingClientRect(), total = r.height - innerHeight; if (total <= 0) return;
        var p = clamp(-r.top / total, 0, 1), dist = Math.max(0, track.scrollWidth - innerWidth);
        track.style.transform = 'translate3d(' + (p * dist) + 'px,0,0)';
        bar.style.setProperty('--lp', p); var n = clamp(Math.round(p * 3) + 1, 1, 4); nEl.textContent = '0' + n;
      };
      addEventListener('scroll', function () { if (!lt) { lt = true; raf(lbUpdate); } }, { passive: true }); addEventListener('resize', lbUpdate); lbUpdate();
    }

    var hero = document.querySelector('[data-hero]'); if (!hero) return;
    var photo = hero.querySelector('.hero-photo'), visible = true, glOn = false;
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(hero);

    /* gyro tilt on phones (iOS asks permission once, on first touch) */
    if (COARSE && !REDUCED && window.DeviceOrientationEvent) {
      var onOri = function (e) { if (e.gamma == null) return; look.tx = clamp(e.gamma / 22, -1, 1); look.ty = clamp((e.beta - 55) / 22, -1, 1); };
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        addEventListener('touchend', function ask() { removeEventListener('touchend', ask); DeviceOrientationEvent.requestPermission().then(function (s) { if (s === 'granted') addEventListener('deviceorientation', onOri); }).catch(function () {}); }, { once: true });
      } else addEventListener('deviceorientation', onOri);
    }
    hero.addEventListener('pointerleave', function () { if (FINE) { look.tx = 0; look.ty = 0; } });

    /* smoothing loop shared by CSS parallax and the shader */
    (function loop() {
      look.x += (look.tx - look.x) * .06; look.y += (look.ty - look.y) * .06;
      if (visible && !REDUCED) { photo.style.setProperty('--mx', look.x.toFixed(4)); photo.style.setProperty('--my', look.y.toFixed(4)); }
      raf(loop);
    })();

    /* optional looping video: drop /videos/hero.mp4 into public and it takes over automatically */
    if (!REDUCED && !SAVE) {
      fetch('/videos/hero.mp4', { method: 'HEAD' }).then(function (r) {
        if (!r.ok || !/video|octet/i.test(r.headers.get('content-type') || '')) return;
        var v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.autoplay = true; v.preload = 'auto';
        v.poster = '/images/maison-runway.jpg'; v.src = '/videos/hero.mp4';
        v.addEventListener('playing', function () { v.classList.add('is-on'); glOn = false; var c = photo.querySelector('.hero-gl'); if (c) c.classList.remove('is-on'); }, { once: true });
        photo.appendChild(v); v.play().catch(function () {});
      }).catch(function () {});
    }

    /* ---- WebGL hero: mouse ripple, chromatic edge, volumetric spot beams ---- */
    if (REDUCED || SAVE || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4)) return;
    var cv = document.createElement('canvas'); cv.className = 'hero-gl';
    var gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return;
    var VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    var FS = 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 res,img,m,par,pos;uniform float time,str;'
      + 'vec3 beam(vec2 q,vec2 L,float seed){vec2 d=q-L;float a=atan(d.y,d.x);float r=length(d*vec2(1.78,1.));'
      + 'float rays=pow(max(0.,sin(a*16.+seed+time*.22)*.5+.5),6.)*.7+pow(max(0.,sin(a*7.-seed+time*.13)*.5+.5),3.)*.3;'
      + 'float down=smoothstep(0.,-.35,d.y);float fall=exp(-r*2.6);float fl=.85+.15*sin(time*1.7+seed*3.);'
      + 'return vec3(1.,.84,.52)*rays*down*fall*fl*.2;}'
      + 'void main(){float ra=res.x/res.y,ia=img.x/img.y;vec2 s=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);'
      + 'vec2 uv=v+par*.012;vec2 d=v-m;float r=length(d*vec2(ra,1.));float f=exp(-r*5.5);'
      + 'vec2 disp=normalize(d+1e-4)*sin(r*34.-time*3.2)*f*.0075*str;'
      + 'uv+=disp+vec2(sin(v.y*8.+time*.5),cos(v.x*6.+time*.4))*.0007;'
      + 'vec2 q=uv*s+(1.-s)*pos;'
      + 'float ab=.0016*str*f*8.;vec3 c=vec3(texture2D(t,q+disp*ab*60.).r,texture2D(t,q).g,texture2D(t,q-disp*ab*60.).b);'
      + 'vec3 b=beam(q,vec2(.616,.892),0.)+beam(q,vec2(.6875,.892),2.1)+beam(q,vec2(.7625,.892),4.3);'
      + 'c+=b*(1.-c*.5);gl_FragColor=vec4(c,1.);}';
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) return;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['res', 'img', 'm', 'par', 'pos', 'time', 'str', 't'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var image = new Image();
    image.onload = function () {
      var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U.t, 0); gl.uniform2f(U.img, image.naturalWidth, image.naturalHeight);
      photo.appendChild(cv); glOn = true; start();
    };
    image.src = '/images/maison-runway.jpg';
    var mx = .5, my = .5, pmx = .5, pmy = .5, str = 0, t0 = performance.now(), first = true;
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = 1 - (e.clientY - r.top) / r.height; });
    function size() { var dpr = Math.min(1.5, devicePixelRatio || 1), r = photo.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.res, cv.width, cv.height); if (innerWidth <= 760) gl.uniform2f(U.pos, .60, .70); else gl.uniform2f(U.pos, .62, .60); }
    function start() {
      size(); addEventListener('resize', size);
      (function draw() {
        if (!glOn) return;
        if (visible) {
          var sp = Math.hypot(mx - pmx, my - pmy); pmx += (mx - pmx) * .12; pmy += (my - pmy) * .12; str += (clamp(sp * 40, 0, 1) - str) * .08;
          gl.uniform2f(U.m, pmx, pmy); gl.uniform2f(U.par, 0, 0); gl.uniform1f(U.time, (performance.now() - t0) / 1000); gl.uniform1f(U.str, str + .12);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          if (first) { first = false; cv.classList.add('is-on'); }
        }
        raf(draw);
      })();
    }
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); glOn = false; cv.remove(); });
  });

  /* ---- Confetti + curtain call, used by the order-success page ---- */
  MN.confetti = function (x, y) {
    if (REDUCED) return;
    var c = document.createElement('canvas'); c.className = 'confetti'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
    var ctx = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr, P = [], cols = ['#d9b777', '#ecd194', '#c9a86c', '#f5efe0', '#9a732f'];
    for (var i = 0; i < 170; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 2.3, v = (7 + Math.random() * 11) * dpr; P.push({ x: x * dpr, y: y * dpr, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: (4 + Math.random() * 6) * dpr, h: (2 + Math.random() * 4) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .35, c: cols[i % cols.length] }); }
    var t0 = performance.now();
    (function tick(now) {
      var k = (now - t0) / 4200; ctx.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += .32 * dpr; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k * k); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
      if (k < 1) raf(tick); else c.remove();
    })(t0);
  };
  MN.curtainCall = function () {
    if (REDUCED) return;
    var key = 'mn-cc:' + location.search, done = false;
    try { done = sessionStorage.getItem(key) === '1'; sessionStorage.setItem(key, '1'); } catch (e) {}
    if (done) return;
    var el = document.createElement('div'); el.className = 'curtain-call'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="runway-curtain runway-curtain-start"></div><div class="runway-curtain runway-curtain-end"></div><div class="runway-valance"></div>';
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('is-opening'); snd.whoosh(); }, 500);
    setTimeout(function () { MN.confetti(innerWidth / 2, innerHeight * .55); snd.chime(); }, 2300);
    setTimeout(function () { el.remove(); }, 4600);
  };
})();
