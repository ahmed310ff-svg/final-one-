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

/* Cinematic curtain opening: once per tab session, always skippable. */
(function runwayIntro() {
  const intro = document.querySelector('[data-runway-intro]');
  if (!intro) return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  try { seen = sessionStorage.getItem('mn-runway-seen') === '1'; } catch (e) {}
  if (seen) { intro.hidden = true; return; }
  document.body.classList.add('runway-locked');
  const title = intro.querySelector('.runway-title');
  const skipButton = intro.querySelector('[data-runway-skip]');
  const shopEntry = document.querySelector('.hero a[href="/collections.html"]');
  const timers = [];
  let ready = false, closed = false;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const open = () => {
    if (intro.classList.contains('is-opening')) return;
    intro.classList.add('is-opening');
    ready = true;
    MN.sound?.whoosh();
    later(() => MN.splitIn(title), REDUCED ? 0 : 2500);
  };
  const close = () => {
    if (closed) return; closed = true;
    timers.forEach(clearTimeout);
    open();
    document.body.classList.remove('runway-locked');
    try { sessionStorage.setItem('mn-runway-seen', '1'); } catch (e) {}
    intro.classList.add('is-leaving');
    later(() => { intro.hidden = true; shopEntry?.focus({ preventScroll: true }); }, REDUCED ? 0 : 950);
  };
  MN.split(title);
  later(open, REDUCED ? 0 : 1500);
  later(close, REDUCED ? 6000 : 10500);
  MN.dust(intro.querySelector('[data-dust]'));
  skipButton?.focus({ preventScroll: true });
  skipButton?.addEventListener('click', close);
  intro.querySelector('a[href="/collections.html"]')?.addEventListener('click', () => {
    try { sessionStorage.setItem('mn-runway-seen', '1'); } catch (e) {}
  });
  intro.addEventListener('click', e => { if (!e.target.closest('a,button')) close(); });
  intro.addEventListener('pointermove', e => {
    intro.style.setProperty('--spot-x', e.clientX + 'px');
    intro.style.setProperty('--spot-y', e.clientY + 'px');
  }, { passive: true });
  const early = () => { if (ready) close(); };
  intro.addEventListener('wheel', early, { passive: true });
  intro.addEventListener('touchmove', early, { passive: true });
  document.addEventListener('keydown', e => {
    if (closed) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'Tab') {
      const items = [...intro.querySelectorAll('a[href], button:not([disabled])')]; if (!items.length) return;
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0].focus(); }
    }
  });
})();
