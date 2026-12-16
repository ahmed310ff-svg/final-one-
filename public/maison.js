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



