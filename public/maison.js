/* MAISON NOIR — Shared storefront shell (injected once, used by every page) */
(function injectShell() {
  var TOPBAR = '<div class="topbar">شحن مجاني للطلبات من 1000 ج.م فأكثر · توصيل لكل محافظات مصر</div>';
  var HEART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 21s-7-4.5-7-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2c0 5.5-7 10-7 10z"/></svg>';
  var USER = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>';
  var BAG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 6h15l-1.5 9h-12z"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M6 6L5 3H2"/></svg>';
  var MENU = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

  function tools(kind) {
    var toolsHtml = '';
    if (kind !== 'none') toolsHtml += '<a href="/wishlist.html" class="tool-btn" title="المفضلة" aria-label="المفضلة">' + HEART + '</a>';
    toolsHtml += '<a href="/login.html" class="tool-btn" title="حسابي" aria-label="حسابي">' + USER + '</a>';
    if (kind === 'full' || kind === 'cart') {
      toolsHtml += '<button type="button" class="tool-btn" data-open-cart title="السلة" aria-label="السلة" aria-haspopup="dialog">' + BAG + '<span class="badge" data-cart-count style="display:none">0</span></button>';
    }
    return '<div class="header-tools">' + toolsHtml + '</div>';
  }
  function headerHtml(variant, activeHref) {
    var parts = (variant || '').split('-');
    var navKind = parts[0], toolsKind = parts[1] || 'full';
    var navLinks = navKind === 'account'
      ? '<a href="/">الرئيسية</a><a href="/collections.html">المجموعات</a><a href="/orders.html">طلباتي</a>'
      : '<a href="/">الرئيسية</a><a href="/collections.html">المجموعات</a><a href="/story.html">قصتنا</a><a href="/contact.html">تواصل</a>';
    navLinks = navLinks.replace(
      'href="' + activeHref + '"',
      'href="' + activeHref + '" class="active" aria-current="page"'
    );
    return '<header class="site-header">'
      + '<button type="button" class="mobile-nav-toggle" aria-label="القائمة" aria-expanded="false">' + MENU + '</button>'
      + '<a href="/" class="brand">MAISON <span>NOIR</span></a>'
      + '<nav class="nav" aria-label="التنقل الرئيسي">' + navLinks + '</nav>'
      + tools(toolsKind)
      + '</header>';
  }
  var FOOTER_FULL = '<footer class="site-footer"><div class="container">'
    + '<div class="footer-grid">'
    + '<div><div class="footer-brand">MAISON NOIR</div><p>اختيارات استثنائية لأسلوب حياة أكثر أناقة. تفاصيل مدروسة، جودة نعتز بها، وتجربة تسوّق هادئة.</p></div>'
    + '<div class="footer-col"><h4>تسوق</h4><a href="/collections.html">كل المجموعات</a><a href="/collections.html">جديد</a><a href="/wishlist.html">المفضلة</a></div>'
    + '<div class="footer-col"><h4>خدمة العملاء</h4><a href="/track.html">تتبع طلبك</a><a href="/orders.html">طلباتي</a><a href="/contact.html">تواصل معنا</a><a href="/login.html">حسابي</a></div>'
    + '<div class="footer-col"><h4>الماركة</h4><a href="/story.html">قصتنا</a><a href="/contact.html">الشحن والتوصيل</a></div>'
    + '</div>'
    + '<div class="footer-policy-links"><a href="/policy.html#shipping">الشحن والتوصيل</a><a href="/policy.html#exchange">الاستبدال</a><a href="/policy.html#privacy">الخصوصية</a><a href="/policy.html#terms">الشروط والأحكام</a><a href="/profile.html">حسابي والعناوين</a></div>'
    + '<div class="footer-bottom"><span>© 2026 MAISON NOIR. جميع الحقوق محفوظة.</span><span>صُنع بعناية في مصر</span></div>'
    + '</div></footer>';
  var FOOTER_MIN = '<footer class="site-footer"><div class="container">'
    + '<div class="footer-policy-links"><a href="/policy.html#shipping">الشحن والتوصيل</a><a href="/policy.html#exchange">الاستبدال</a><a href="/policy.html#privacy">الخصوصية</a><a href="/policy.html#terms">الشروط والأحكام</a><a href="/profile.html">حسابي والعناوين</a></div>'
    + '<div class="footer-bottom" style="border:none;padding:0"><span>© 2026 MAISON NOIR</span></div>'
    + '</div></footer>';
  var CART_DRAWER = '<div class="drawer-backdrop"><aside class="cart-drawer" role="dialog" aria-modal="true" aria-label="سلة التسوق">'
    + '<div class="cart-head"><h3>السلة</h3><button type="button" data-close-cart aria-label="إغلاق السلة" style="font-size:24px;line-height:1;color:var(--muted)">×</button></div>'
    + '<div class="cart-body"></div>'
    + '<div class="cart-foot"><div class="cart-total"><span>المجموع</span><strong data-cart-total>0 ج.م</strong></div>'
    + '<a href="/checkout.html" class="btn btn-primary btn-full">إتمام الطلب</a>'
    + '<button type="button" data-close-cart class="btn btn-outline btn-full mt-2" style="margin-top:10px">متابعة التسوق</button></div>'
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

/* MAISON NOIR — Shared utilities */
window.MN = {
  shipping() { return this._shipping ||= fetch("/api/shipping", {cache:"no-store"}).then(r=>r.json()); },
  normalizeSearch(s) {
    return String(s || "").normalize("NFKC").toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "").replace(/ـ/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
      .replace(/[\s\-_]+/g, " ").trim();
  },
  money(n) {
    return Number(n || 0).toLocaleString("ar-EG") + " ج.م";
  },
  esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  },
  img(p) {
    return p.img || (p.images && p.images[0]) || "";
  },
  price(p) {
    return Math.round(Number(p.p || 0) * (100 - Number(p.d || 0)) / 100);
  },
  async products() {
    const r = await fetch("/api/products", { cache: "no-store" });
    const d = await r.json();
    if (!d.ok) throw new Error("تعذر تحميل المنتجات");
    return d.products || [];
  },
  async product(id) {
    const r = await fetch("/api/products/" + encodeURIComponent(id), { cache: "no-store" });
    const d = await r.json();
    if (!d.ok) throw new Error("المنتج غير موجود");
    return { ...(d.product || d), reviews_list: d.reviews || [] };
  },
  async me() {
    try {
      const r = await fetch("/api/me", { cache: "no-store" });
      if (!r.ok) return null;
      const d = await r.json();
      return d && d.ok ? { ...d, user: { id: d.id, is_admin: !!d.is_admin } } : null;
    } catch {
      return null;
    }
  },
  cart: {
    key: "mn_cart",
    get() {
      try { return JSON.parse(localStorage.getItem(this.key) || "[]"); }
      catch { return []; }
    },
    set(items) {
      localStorage.setItem(this.key, JSON.stringify(items));
      window.dispatchEvent(new CustomEvent("mn:cart"));
    },
    add(item) {
      const items = this.get();
      const idx = items.findIndex(x => String(x.id) === String(item.id) && x.size === item.size && x.color === item.color);
      if (idx >= 0) items[idx].qty = (items[idx].qty || 1) + (item.qty || 1);
      else items.push({ ...item, qty: item.qty || 1 });
      this.set(items);
    },
    remove(id, size, color) {
      this.set(this.get().filter(x => !(String(x.id) === String(id) && x.size === size && x.color === color)));
    },
    updateQty(id, size, color, qty) {
      const items = this.get();
      const it = items.find(x => String(x.id) === String(id) && x.size === size && x.color === color);
      if (it) {
        it.qty = Math.max(1, qty);
        this.set(items);
      }
    },
    count() {
      return this.get().reduce((s, x) => s + (x.qty || 1), 0);
    },
    total() {
      return this.get().reduce((s, x) => s + (x.price || 0) * (x.qty || 1), 0);
    },
    clear() { this.set([]); }
  },
  toast(msg, isError) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle("error", !!isError);
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2800);
  },
  productCard(p) {
    const price = this.price(p);
    const img = this.img(p);
    const old = Number(p.d) > 0 ? `<span class="old">${this.money(p.p)}</span>` : "";
    const saveBadge = Number(p.d) > 0
      ? `<span class="badge-save">وفّر ${Number(p.d)}%</span>`
      : "";
    const quick = Number(p.stock || 0) > 0
      ? `<span class="quick"><button type="button" class="quick-add-btn" data-quick-add="${this.esc(p.id)}" aria-label="إضافة سريعة: ${this.esc(p.ar || p.en || "منتج")}">إضافة سريعة</button></span>`
      : "";
    return `
      <article class="product-card reveal" data-product-id="${this.esc(p.id)}">
        <a href="/product.html?id=${encodeURIComponent(p.id)}" class="thumb">
          ${img
            ? `<img src="${this.esc(img)}" alt="${this.esc(p.ar || p.en || "")}" loading="lazy">`
            : `<div style="height:100%;display:grid;place-items:center;color:var(--muted);font-size:32px">✧</div>`}
          ${saveBadge}
          ${quick}
        </a>
        <div class="meta">
          ${p.c ? `<div class="cat">${this.esc(({clothes:"ملابس",electronics:"إلكترونيات",acc:"إكسسوارات",home:"المنزل"})[String(p.c).toLowerCase()]||p.c)}</div>` : ""}
          <a href="/product.html?id=${encodeURIComponent(p.id)}" class="name">${this.esc(p.ar || p.en || "منتج")}</a>
          <div class="price">${this.money(price)}${old}</div>
          ${Number(p.rating)>0?`<div class="card-rating"><span>★</span> ${Number(p.rating).toFixed(1)} <small>(${Number(p.reviews||0)})</small></div>`:""}
        </div>
      </article>`;
  },
};

/* Cart badge + drawer helpers */
function updateCartBadge() {
  const n = MN.cart.count();
  document.querySelectorAll("[data-cart-count]").forEach(el => {
    el.textContent = n;
    el.style.display = n ? "" : "none";
  });
}

let _cartReturnFocus = null;

function openCart() {
  const bd = document.querySelector(".drawer-backdrop");
  if (!bd) return;
  _cartReturnFocus = document.activeElement;
  bd.classList.add("open");
  renderCartDrawer();
  const closeBtn = bd.querySelector("[data-close-cart]");
  if (closeBtn) closeBtn.focus();
}

function closeCart() {
  const bd = document.querySelector(".drawer-backdrop");
  if (!bd || !bd.classList.contains("open")) return;
  bd.classList.remove("open");
  if (_cartReturnFocus && typeof _cartReturnFocus.focus === "function") _cartReturnFocus.focus();
  _cartReturnFocus = null;
}

function cartKeydown(e) {
  const bd = document.querySelector(".drawer-backdrop");
  if (!bd || !bd.classList.contains("open")) return;
  if (e.key === "Escape") { closeCart(); return; }
  if (e.key === "Tab") {
    const focusables = [...bd.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])')]
      .filter(el => el.offsetParent !== null || el === document.activeElement);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}
document.addEventListener("keydown", cartKeydown);

function renderCartDrawer() {
  const body = document.querySelector(".cart-body");
  const totalEl = document.querySelector("[data-cart-total]");
  if (!body) return;
  const items = MN.cart.get();
  const subtotal = MN.cart.total();
  const shippingMeta = window.__MN_FREE_SHIPPING__ || { free_over: 1000 };
  const freeOver = Number(shippingMeta.free_over || 1000);
  const remaining = Math.max(0, freeOver - subtotal);
  const progress = freeOver > 0 ? Math.min(100, Math.round((subtotal / freeOver) * 100)) : 100;
  const shippingHtml = items.length ? `
    <div class="free-shipping" role="status" aria-live="polite">
      <p>${remaining > 0
        ? `أضف <strong>${MN.money(remaining)}</strong> لتحصل على شحن مجاني`
        : "مبروك! حصلت على شحن مجاني لهذا الطلب"}</p>
      <div class="free-shipping-track" aria-hidden="true"><div class="free-shipping-fill" style="width:${progress}%"></div></div>
    </div>` : "";
  if (!items.length) {
    body.innerHTML = `<div class="cart-empty"><p>سلتك فارغة</p><a href="/collections.html" class="btn btn-outline btn-sm mt-4" style="margin-top:20px">تصفح المجموعة</a></div>`;
  } else {
    body.innerHTML = shippingHtml + items.map(it => `
      <div class="cart-item">
        <img src="${MN.esc(it.img || "")}" alt="${MN.esc(it.name || "")}" loading="lazy">
        <div class="info">
          <h4>${MN.esc(it.name)}</h4>
          <p>${it.color ? MN.esc(it.color) + " · " : ""}${it.size ? MN.esc(it.size) : ""}</p>
          <div class="qty">
            <button type="button" data-qty-minus="${MN.esc(it.id)}" data-size="${MN.esc(it.size||"")}" data-color="${MN.esc(it.color||"")}">−</button>
            <span>${it.qty || 1}</span>
            <button type="button" data-qty-plus="${MN.esc(it.id)}" data-size="${MN.esc(it.size||"")}" data-color="${MN.esc(it.color||"")}">+</button>
          </div>
          <button type="button" class="remove" data-remove="${MN.esc(it.id)}" data-size="${MN.esc(it.size||"")}" data-color="${MN.esc(it.color||"")}">إزالة</button>
        </div>
        <div style="font-size:14px;white-space:nowrap">${MN.money((it.price||0)*(it.qty||1))}</div>
      </div>
    `).join("");
  }
  if (totalEl) totalEl.textContent = MN.money(MN.cart.total());

  body.querySelectorAll("[data-qty-minus]").forEach(btn => {
    btn.onclick = () => {
      const it = MN.cart.get().find(x => String(x.id) === btn.dataset.qtyMinus && (x.size||"") === btn.dataset.size && (x.color||"") === btn.dataset.color);
      if (it && it.qty > 1) MN.cart.updateQty(it.id, it.size, it.color, it.qty - 1);
      else MN.cart.remove(btn.dataset.qtyMinus, btn.dataset.size, btn.dataset.color);
      renderCartDrawer(); updateCartBadge();
    };
  });
  body.querySelectorAll("[data-qty-plus]").forEach(btn => {
    btn.onclick = () => {
      const it = MN.cart.get().find(x => String(x.id) === btn.dataset.qtyPlus && (x.size||"") === btn.dataset.size && (x.color||"") === btn.dataset.color);
      if (it) MN.cart.updateQty(it.id, it.size, it.color, (it.qty||1) + 1);
      renderCartDrawer(); updateCartBadge();
    };
  });
  body.querySelectorAll("[data-remove]").forEach(btn => {
    btn.onclick = () => {
      MN.cart.remove(btn.dataset.remove, btn.dataset.size, btn.dataset.color);
      renderCartDrawer(); updateCartBadge();
    };
  });
}

document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();
  window.addEventListener("mn:cart", updateCartBadge);

  document.querySelectorAll("[data-open-cart]").forEach(el => {
    el.addEventListener("click", e => { e.preventDefault(); openCart(); });
  });
  document.querySelectorAll("[data-close-cart]").forEach(el => {
    el.addEventListener("click", closeCart);
  });
  const bd = document.querySelector(".drawer-backdrop");
  if (bd) bd.addEventListener("click", e => { if (e.target === bd) closeCart(); });
});


/* Accessible responsive navigation */
document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector(".mobile-nav-toggle");
  const nav = document.querySelector(".site-header .nav");
  if (!toggle || !nav) return;
  toggle.setAttribute("aria-expanded", "false");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("nav-open");
    toggle.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("nav-visible", open);
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("nav-open"); document.body.classList.remove("nav-visible"); toggle.setAttribute("aria-expanded", "false");
  }));
  document.addEventListener("keydown", e => { if (e.key === "Escape") { nav.classList.remove("nav-open"); document.body.classList.remove("nav-visible"); toggle.setAttribute("aria-expanded", "false"); } });
});


/* Account shortcuts and customer sign-out */
document.addEventListener("DOMContentLoaded", async () => {
  const me = await MN.me();
  if (!me || !me.ok) return;

  document.querySelectorAll('a[href="/login.html"]').forEach(a => {
    a.href = "/profile.html";
    a.setAttribute("aria-label", "حسابي");
    a.title = "حسابي";
  });

  // Show an admin-only dashboard entry in the storefront navigation.
  // The server still protects /admin.html and every admin API independently.
  if (me.user && me.user.is_admin) {
    document.querySelectorAll(".site-header .nav").forEach(nav => {
      if (!nav.querySelector('[data-admin-dashboard]')) {
        const adminLink = document.createElement("a");
        adminLink.href = "/admin.html";
        adminLink.className = "admin-nav-link";
        adminLink.setAttribute("data-admin-dashboard", "");
        adminLink.textContent = "لوحة الأدمن";
        adminLink.setAttribute("aria-label", "فتح لوحة تحكم الإدارة");
        nav.appendChild(adminLink);
      }
    });
    // On storefront pages with a compact tools area, add a prominent shortcut too.
    document.querySelectorAll(".site-header .header-tools").forEach(tools => {
      if (!tools.querySelector('[data-admin-dashboard]')) {
        const adminLink = document.createElement("a");
        adminLink.href = "/admin.html";
        adminLink.className = "admin-header-link";
        adminLink.setAttribute("data-admin-dashboard", "");
        adminLink.textContent = "لوحة الأدمن";
        tools.appendChild(adminLink);
      }
    });
  }

  // Keep a visible sign-out shortcut in the shared desktop/mobile header.
  document.querySelectorAll(".site-header .header-tools").forEach(tools => {
    if (!tools.querySelector('[data-logout]')) {
      const logout = document.createElement("button");
      logout.type = "button";
      logout.className = "tool-btn header-logout";
      logout.setAttribute("data-logout", "");
      logout.textContent = "خروج";
      logout.setAttribute("aria-label", "تسجيل الخروج");
      logout.title = "تسجيل الخروج";
      tools.appendChild(logout);
    }
  });
});

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-logout]");
  if (!button) return;
  if (button.dataset.busy === "true") return;
  if (!window.confirm("هل تريد تسجيل الخروج من حسابك؟")) return;

  button.dataset.busy = "true";
  button.disabled = true;
  const originalText = button.textContent;
  button.textContent = "جارٍ الخروج...";
  try {
    const response = await fetch("/api/logout", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store"
    });
    if (!response.ok) throw new Error("LOGOUT_FAILED");
    window.location.replace("/");
  } catch {
    button.disabled = false;
    button.dataset.busy = "false";
    button.textContent = originalText;
    MN.toast("تعذر تسجيل الخروج. حاول مرة أخرى.", true);
  }
});


// Keep the storefront free-shipping announcement in sync with admin settings.
document.addEventListener("DOMContentLoaded", () => {
  MN.shipping().then(cfg => {
    if (!cfg || !cfg.ok) return;
    window.__MN_FREE_SHIPPING__ = cfg;
    document.querySelectorAll(".topbar").forEach(el => {
      el.textContent = "شحن مجاني للطلبات من " + Number(cfg.free_over || 1000).toLocaleString("ar-EG") + " ج.م فأكثر";
    });
    if (document.querySelector(".drawer-backdrop.open")) renderCartDrawer();
  }).catch(() => {});
});


/* Shared retry buttons (data-retry) — delegated so inline onclick is never needed (CSP). */
document.addEventListener("click", e => {
  if (!e.target.closest("[data-retry]")) return;
  location.reload();
});

/* Persist a signed-in customer's unfinished cart for admin recovery reporting. */
(() => {
  let syncTimer = null, signedIn = false, syncing = false;
  const sync = async () => {
    if (!signedIn || syncing) return;
    syncing = true;
    try { await fetch('/api/abandoned-cart', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:MN.cart.get()})}); }
    catch (_) {} finally { syncing = false; }
  };
  window.addEventListener('mn:cart', () => { if (!signedIn) return; clearTimeout(syncTimer); syncTimer=setTimeout(sync,650); });
  document.addEventListener('DOMContentLoaded', async () => {
    try { const me=await MN.me(); signedIn=!!(me&&me.ok); if(signedIn && MN.cart.get().length) sync(); } catch (_) {}
  });
})();

/* ===== Quiet Luxury interactions (frontend only) ===== */
(function luxuryInteractions() {
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initReveal(scope = document) {
    const els = scope.querySelectorAll(".reveal:not(.is-visible)");
    if (!els.length) return;
    if (REDUCED || !("IntersectionObserver" in window)) {
      els.forEach(el => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: .12, rootMargin: "0px 0px -6% 0px" });
    els.forEach(el => io.observe(el));
  }

  function initHeroParallax() {
    const bg = document.querySelector(".hero-bg");
    if (!bg || REDUCED) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY || 0;
        if (y < window.innerHeight * 1.2) bg.style.transform = `scale(1.04) translateY(${Math.round(y * .12)}px)`;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  const RECENT_KEY = "mn_recently_viewed";
  function readRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); }
    catch { return []; }
  }
  function writeRecent(items) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, 8))); } catch (_) {}
  }
  function rememberProduct(product) {
    if (!product || product.id == null) return;
    const id = String(product.id);
    const rest = readRecent().filter(x => String(x.id) !== id);
    writeRecent([
      { id: product.id, ar: product.ar || product.en || "", en: product.en || "", c: product.c || "", p: product.p, d: product.d, rating: product.rating, reviews: product.reviews, stock: product.stock, img: product.img || MN.img(product), images: product.images || [] },
      ...rest
    ]);
  }
  function renderRecentlyViewed() {
    const section = document.querySelector("[data-recently-viewed]");
    const rail = section ? section.querySelector("[data-recently-rail]") : null;
    if (!section || !rail) return;
    const items = readRecent().filter(x => x && x.id != null);
    if (!items.length) { section.classList.remove("has-items"); rail.innerHTML = ""; return; }
    section.classList.add("has-items");
    rail.innerHTML = items.map(p => MN.productCard(p)).join("");
    initReveal(section);
  }

/* ===== Quick Add modal (delegated, frontend only) ===== */
(function quickAdd() {
  let productsCache = null;
  let productsPromise = null;
  let quickReturnFocus = null;
  let quickOverlay = null;

  const colorEntries = c => Object.entries(c.sizes || {}).filter(([k]) => String(k).trim());
  const colorAvailable = c => Number(c.stock || 0) > 0;

  async function loadProductsForQuickAdd() {
    if (productsCache) return productsCache;
    if (!productsPromise) {
      productsPromise = MN.products()
        .then(list => { productsCache = list; return list; })
        .catch(err => { productsPromise = null; throw err; });
    }
    return productsPromise;
  }

  function closeQuickAdd() {
    if (!quickOverlay) return;
    quickOverlay.remove();
    quickOverlay = null;
    document.removeEventListener("keydown", quickKeydown, true);
    if (quickReturnFocus && typeof quickReturnFocus.focus === "function") quickReturnFocus.focus();
    quickReturnFocus = null;
  }
  function quickKeydown(e) {
    if (!quickOverlay) return;
    if (e.key === "Escape") { closeQuickAdd(); return; }
    if (e.key === "Tab") {
      const focusables = [...quickOverlay.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])')]
        .filter(el => el.offsetParent !== null || el === document.activeElement);
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  window.MN.rememberProduct = rememberProduct;
  window.MN.renderRecentlyViewed = renderRecentlyViewed;
  window.MN.initLuxuryReveal = initReveal;

  document.addEventListener("DOMContentLoaded", () => {
    initReveal();
    initHeroParallax();
    renderRecentlyViewed();
    document.querySelectorAll(".product-card").forEach(card => card.classList.remove("reveal"));
    const header = document.querySelector(".site-header");
    if (header && !REDUCED) {
      const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }
    const mo = new MutationObserver(() => initReveal());
    mo.observe(document.body, { childList: true, subtree: true });
  });

  async function openQuickAdd(productId, trigger) {
    quickReturnFocus = trigger && typeof trigger.focus === "function" ? trigger : document.activeElement;
    let group = null;
    try {
      const list = await loadProductsForQuickAdd();
      group = list.find(p => String(p.id) === String(productId)) || null;
    } catch (_) { group = null; }
    if (!group?.colors?.length) {
      try { group = await MN.product(productId); } catch (_) { group = null; }
    }
    if (!group?.colors?.length) { MN.toast("تعذر تحميل المنتج للإضافة السريعة", true); return; }

    const colors = group.colors;
    let selected = colors.find(c => String(c.id) === String(productId)) || colors.find(colorAvailable) || colors[0];
    let selectedSize = "";
    const money = n => MN.money(Math.round(Number(n || 0)));
    const gallery = c => (Array.isArray(c.images) && c.images.length ? c.images : [c.img]).filter(Boolean);

    const overlay = document.createElement("div");
    overlay.className = "quick-modal-backdrop";
    overlay.innerHTML = `<section class="quick-modal" role="dialog" aria-modal="true" aria-labelledby="quickTitle"><div class="quick-modal-head"><div><span class="eyebrow">إضافة سريعة</span><h2 id="quickTitle"></h2></div><button type="button" class="quick-close" data-quick-close aria-label="إغلاق الإضافة السريعة">×</button></div><img class="main" alt=""><div class="quick-body"></div></section>`;
    document.body.appendChild(overlay);
    quickOverlay = overlay;
    overlay.querySelector("[data-quick-close]").onclick = closeQuickAdd;
    overlay.addEventListener("click", e => { if (e.target === overlay) closeQuickAdd(); });
    document.addEventListener("keydown", quickKeydown, true);

    function renderQuick() {
      const sizes = colorEntries(selected);
      if (!sizes.some(([s, q]) => s === selectedSize && Number(q) > 0)) {
        selectedSize = (sizes.find(([, q]) => Number(q) > 0) || [])[0] || "";
      }
      const price = Math.round(Number(selected.p || 0) * (100 - Number(selected.d || 0)) / 100);
      const imgs = gallery(selected);
      overlay.querySelector("#quickTitle").textContent = group.ar || group.en || "منتج";
      const mainImg = overlay.querySelector("img.main");
      mainImg.src = imgs[0] || "";
      mainImg.alt = group.ar || group.en || "";
      mainImg.style.display = imgs[0] ? "" : "none";
      overlay.querySelector(".quick-body").innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
          <strong style="font-family:var(--font-serif);font-size:26px;color:var(--lux-gold2)">${money(price)}</strong>
          ${Number(selected.d) > 0 ? `<span style="color:var(--muted);text-decoration:line-through">${money(selected.p)}</span>` : ""}
        </div>
        ${colors.length > 1 ? `<div class="option-group"><span class="option-label">اللون: <b>${MN.esc(selected.name || "")}</b></span><div class="quick-options">${colors.map(c => `<button type="button" class="size-btn ${c.id === selected.id ? "active" : ""} ${!colorAvailable(c) ? "disabled" : ""}" data-quick-color="${MN.esc(c.id)}" ${!colorAvailable(c) ? "disabled" : ""}>${MN.esc(c.name || "لون")}</button>`).join("")}</div></div>` : ""}
        ${sizes.length ? `<div class="option-group"><span class="option-label">المقاس</span><div class="quick-options">${sizes.map(([sz, qty]) => `<button type="button" class="size-btn ${sz === selectedSize ? "active" : ""} ${Number(qty) <= 0 ? "disabled" : ""}" data-quick-size="${MN.esc(sz)}" ${Number(qty) <= 0 ? "disabled" : ""}>${MN.esc(sz)}</button>`).join("")}</div></div>` : `<p class="stock-hint">${colorAvailable(selected) ? "متاح للإضافة فوراً" : "نفدت هذه القطعة حالياً"}</p>`}
        <button type="button" class="btn btn-primary btn-full" data-quick-confirm ${!colorAvailable(selected) ? "disabled" : ""}>${colorAvailable(selected) ? "أضف إلى السلة" : "غير متاح حالياً"}</button>
        <a class="btn btn-outline btn-full" style="margin-top:10px" href="/product.html?id=${encodeURIComponent(selected.id)}">عرض التفاصيل الكاملة</a>`;
      overlay.querySelectorAll("[data-quick-color]").forEach(btn => btn.onclick = () => {
        selected = colors.find(c => String(c.id) === btn.dataset.quickColor) || selected;
        selectedSize = "";
        renderQuick();
      });
      overlay.querySelectorAll("[data-quick-size]").forEach(btn => btn.onclick = () => {
        selectedSize = btn.dataset.quickSize;
        overlay.querySelectorAll("[data-quick-size]").forEach(x => x.classList.toggle("active", x === btn));
      });
      const confirmBtn = overlay.querySelector("[data-quick-confirm]");
      if (confirmBtn) confirmBtn.onclick = () => {
        if (!colorAvailable(selected)) { MN.toast("هذا اللون غير متاح حالياً", true); return; }
        if (sizes.length && !selectedSize) { MN.toast("اختر المقاس أولاً", true); return; }
        MN.cart.add({ id: selected.id, name: group.ar || group.en || "منتج", price, img: imgs[0] || "", size: selectedSize, color: selected.name || "", qty: 1 });
        updateCartBadge();
        MN.toast("تمت الإضافة إلى السلة");
        closeQuickAdd();
        openCart();
      };
    }
    renderQuick();
    const first = overlay.querySelector("[data-quick-close]");
    if (first) first.focus();
  }

  document.addEventListener("click", e => {
    const btn = e.target.closest("[data-quick-add]");
    if (!btn) return;
    e.preventDefault();
    openQuickAdd(btn.dataset.quickAdd, btn);
  });
})();
})();

