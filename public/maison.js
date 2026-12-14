/* MAISON NOIR — Shared utilities */
window.MN = {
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
    return `
      <article class="product-card">
        <a href="/product.html?id=${encodeURIComponent(p.id)}" class="thumb">
          ${img
            ? `<img src="${this.esc(img)}" alt="${this.esc(p.ar || p.en || "")}" loading="lazy">`
            : `<div style="height:100%;display:grid;place-items:center;color:var(--muted);font-size:32px">✧</div>`}
        </a>
        <div class="meta">
          ${p.c ? `<div class="cat">${this.esc(({clothes:"ملابس",electronics:"إلكترونيات",acc:"إكسسوارات",home:"المنزل"})[String(p.c).toLowerCase()]||p.c)}</div>` : ""}
          <a href="/product.html?id=${encodeURIComponent(p.id)}" class="name">${this.esc(p.ar || p.en || "منتج")}</a>
          <div class="price">${this.money(price)}${old}</div>
          ${Number(p.rating)>0?`<div class="card-rating"><span>★</span> ${Number(p.rating).toFixed(1)} <small>(${Number(p.reviews||0)})</small></div>`:""}
        </div>
      </article>`;
  }
};

/* Cart badge + drawer helpers */
function updateCartBadge() {
  const n = MN.cart.count();
  document.querySelectorAll("[data-cart-count]").forEach(el => {
    el.textContent = n;
    el.style.display = n ? "" : "none";
  });
}

function openCart() {
  const bd = document.querySelector(".drawer-backdrop");
  if (bd) {
    bd.classList.add("open");
    renderCartDrawer();
  }
}
function closeCart() {
  const bd = document.querySelector(".drawer-backdrop");
  if (bd) bd.classList.remove("open");
}

function renderCartDrawer() {
  const body = document.querySelector(".cart-body");
  const totalEl = document.querySelector("[data-cart-total]");
  if (!body) return;
  const items = MN.cart.get();
  if (!items.length) {
    body.innerHTML = `<div class="cart-empty"><p>سلتك فارغة</p><a href="/collections.html" class="btn btn-outline btn-sm mt-4" style="margin-top:20px">تصفح المجموعة</a></div>`;
  } else {
    body.innerHTML = items.map(it => `
      <div class="cart-item">
        <img src="${MN.esc(it.img || "")}" alt="">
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
  fetch("/api/shipping", { cache: "no-store" }).then(r => r.json()).then(cfg => {
    if (!cfg || !cfg.ok) return;
    document.querySelectorAll(".topbar").forEach(el => {
      el.textContent = "شحن مجاني للطلبات من " + Number(cfg.free_over || 1000).toLocaleString("ar-EG") + " ج.م فأكثر";
    });
  }).catch(() => {});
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

// حد الشحن المجاني يأتي من إعدادات المتجر على كل الصفحات، وليس من نص ثابت.
fetch("/api/shipping", { cache: "no-store" }).then(r => r.json()).then(cfg => {
  if (!cfg || !cfg.ok || !Number.isFinite(Number(cfg.free_over))) return;
  const amount = Number(cfg.free_over).toLocaleString("ar-EG");
  document.querySelectorAll(".topbar").forEach(el => {
    el.textContent = el.textContent.replace(/من\s*[\d٠-٩۰-۹,٬]+\s*ج\.?م/, `من ${amount} ج.م`);
  });
}).catch(() => {});
