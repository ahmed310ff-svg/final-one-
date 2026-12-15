/* Wishlist: GET /api/wishlist, DELETE /api/wishlist?product_id= */
(async () => {
  const grid = document.getElementById('grid');
  async function load() {
    try {
      const me = await MN.me();
      if (!me || !me.user) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>سجّل دخولك</h3><p>لحفظ القطع المفضلة تحتاج إلى حساب</p><a href="/login.html" class="btn btn-outline" style="margin-top:18px">تسجيل الدخول</a></div>';
        return;
      }
      const r = await MN.req('/api/wishlist');
      if (!r.data.ok) throw new Error('WISHLIST_LOAD_FAILED');
      const list = r.data.items || r.data.products || [];
      if (!list.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>لا توجد مفضلات بعد</h3><p>أضف قطعك المفضلة من صفحات المنتجات</p><a href="/collections.html" class="btn btn-outline" style="margin-top:18px">تصفح المجموعات</a></div>';
        return;
      }
      grid.innerHTML = list.map(p => {
        const normalized = {
          id: p.id, ar: p.ar, en: p.en, c: p.category || p.c, p: p.p, d: p.d,
          e: p.e, bg: p.bg, img: p.img, stock: p.stock, rating: 0, reviews: 0
        };
        const card = MN.productCard(normalized);
        return card.replace('</article>', '')
          + '<button type="button" class="text-link danger-link" data-remove-wish="' + MN.esc(p.id) + '" style="display:block;margin:8px 2px 0">إزالة من المفضلة</button></article>';
      }).join('');
      grid.querySelectorAll('[data-remove-wish]').forEach(btn => btn.onclick = async () => {
        btn.disabled = true;
        try {
          const d = await MN.req('/api/wishlist?product_id=' + encodeURIComponent(btn.dataset.removeWish), { method: 'DELETE' });
          if (d.data.ok) { MN.toast('أُزيل من المفضلة'); load(); }
          else { MN.toast('تعذر الإزالة', true); btn.disabled = false; }
        } catch (e) { MN.toast('تعذر الإزالة', true); btn.disabled = false; }
      });
    } catch (e) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>تعذر التحميل</h3><button type="button" class="btn btn-outline btn-sm" data-retry style="margin-top:12px">حاول مرة أخرى</button></div>';
    }
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-retry]')) load(); });
  await load();
})();
