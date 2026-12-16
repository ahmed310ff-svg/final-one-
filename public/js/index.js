/* Homepage: featured (highest rated, in stock) + newest products. Data: GET /api/products */
(async () => {
  const featuredGrid = document.getElementById('featuredGrid');
  const newGrid = document.getElementById('newGrid');
  async function load() {
    try {
      const products = await MN.products();
      const inStock = products.filter(p => Number(p.stock || 0) > 0);
      const pool = inStock.length ? inStock : products;
      const featured = [...pool]
        .sort((a, b) => (Number(b.rating || 0) - Number(a.rating || 0)) || (Number(b.reviews || 0) - Number(a.reviews || 0)))
        .slice(0, 4);
      const newer = [...products].sort((a, b) => Number(b.id || 0) - Number(a.id || 0)).slice(0, 8);
      featuredGrid.innerHTML = featured.map(p => MN.productCard(p)).join('')
        || '<div class="empty-state" style="grid-column:1/-1"><h3>لا توجد منتجات حاليًا</h3><p>تابعنا قريبًا لإضافات جديدة</p></div>';
      newGrid.innerHTML = newer.map(p => MN.productCard(p)).join('')
        || '<div class="empty-state" style="grid-column:1/-1"><p>لا توجد منتجات بعد</p></div>';
      if (typeof MN.initLuxuryReveal === 'function') MN.initLuxuryReveal();
    } catch (e) {
      featuredGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>تعذر تحميل المنتجات</h3><p>تحقق من اتصالك وحاول مرة أخرى</p><button type="button" class="btn btn-outline btn-sm" data-retry style="margin-top:14px">حاول مرة أخرى</button></div>';
      newGrid.innerHTML = '';
    }
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-retry]')) load(); });
  await load();
})();

/* Cinematic curtain opening: shown once per tab session, always skippable. */
(function runwayIntro() {
  const intro = document.querySelector('[data-runway-intro]');
  if (!intro) return;
  let seen = false;
  try { seen = sessionStorage.getItem('mn-runway-seen') === '1'; } catch (e) {}
  if (seen) return;
  intro.hidden = false;
  intro.setAttribute('role', 'dialog');
  intro.setAttribute('aria-modal', 'true');
  document.body.classList.add('runway-locked');
  requestAnimationFrame(() => requestAnimationFrame(() => intro.classList.add('is-opening')));
  const focusable = () => [...intro.querySelectorAll('a[href], button:not([disabled])')];
  const skipButton = intro.querySelector('[data-runway-skip]');
  skipButton?.focus({ preventScroll: true });
  const shopEntry = document.querySelector('.hero a[href="/collections.html"]');
  const close = () => {
    if (intro.hidden) return;
    intro.classList.add('is-opening');
    document.body.classList.remove('runway-locked');
    try { sessionStorage.setItem('mn-runway-seen', '1'); } catch (e) {}
    window.setTimeout(() => { intro.hidden = true; shopEntry?.focus({ preventScroll: true }); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520);
  };
  skipButton?.addEventListener('click', close);
  intro.querySelector('a[href="/collections.html"]')?.addEventListener('click', () => {
    try { sessionStorage.setItem('mn-runway-seen', '1'); } catch (e) {}
  });
  intro.addEventListener('click', e => { if (e.target === intro) close(); });
  intro.addEventListener('wheel', close, { passive: true, once: true });
  intro.addEventListener('touchmove', close, { passive: true, once: true });
  document.addEventListener('keydown', e => {
    if (intro.hidden) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'Tab') {
      const items = focusable(); if (!items.length) return;
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0].focus(); }
    }
  });
})();
