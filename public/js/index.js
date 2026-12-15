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
