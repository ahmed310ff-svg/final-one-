/* My orders: GET /api/my-orders, POST /api/my-orders/:id (cancel) */
(async () => {
  const list = document.getElementById('list');
  const STATUS_AR = {
    pending: 'تم استلام الطلب', confirmed: 'تم تأكيد الطلب', processing: 'قيد التجهيز',
    shipped: 'تم الشحن', out_for_delivery: 'خرج للتوصيل', delivered: 'تم التسليم',
    returned: 'مرتجع', cancelled: 'ملغي'
  };
  const formatDate = value => {
    const n = Number(value);
    const d = new Date(Number.isFinite(n) ? (n < 1e12 ? n * 1000 : n) : value);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
  };
  const cancellable = s => ['pending', 'confirmed', 'processing'].includes(s);

  async function load() {
    try {
      const me = await MN.me();
      if (!me || !me.user) {
        list.innerHTML = '<div class="empty-state"><h3>سجّل دخولك</h3><p>لعرض طلباتك تحتاج إلى حساب</p><a href="/login.html?return=' + encodeURIComponent('/orders.html') + '" class="btn btn-outline" style="margin-top:18px">تسجيل الدخول</a></div>';
        return;
      }
      const r = await MN.req('/api/my-orders');
      if (r.networkError || !r.data.ok) throw new Error((r.data && r.data.error) || 'LOAD_FAILED');
      const orders = r.data.orders || [];
      if (!orders.length) {
        list.innerHTML = '<div class="empty-state"><h3>لا توجد طلبات بعد</h3><p>عند إنشاء أول طلب ستجده هنا</p><a href="/collections.html" class="btn btn-outline" style="margin-top:18px">ابدأ التسوق</a></div>';
        return;
      }
      list.innerHTML = orders.map(o => {
        const ref = o.tracking_code || o.id;
        const itemsText = (o.items || []).map(it => {
          const variant = [it.color, it.size].filter(Boolean).map(MN.esc).join(' · ');
          return MN.esc(it.name || '') + (variant ? ' (' + variant + ')' : '') + ' × ' + MN.esc(it.qty || 1);
        }).join('<br>');
        return '<article class="order-card">'
          + '<div style="min-width:0">'
          + '<div class="o-id">طلب ' + MN.esc(ref) + '</div>'
          + '<div class="o-total">' + MN.money(o.total || 0) + '</div>'
          + '<div class="o-meta">' + MN.esc(STATUS_AR[o.status] || o.status || '') + ' · ' + MN.esc(formatDate(o.created_at)) + '</div>'
          + (itemsText ? '<div class="o-meta" style="margin-top:6px">' + itemsText + '</div>' : '')
          + '</div>'
          + '<div class="o-actions">'
          + '<span class="status-pill ' + MN.esc(o.status || '') + '">' + MN.esc(STATUS_AR[o.status] || o.status || '') + '</span>'
          + (o.tracking_code ? '<a href="/track.html?order=' + encodeURIComponent(o.tracking_code) + '" class="btn btn-outline btn-sm">تتبع الطلب</a>' : '')
          + (cancellable(o.status) ? '<button type="button" class="btn btn-outline btn-sm cancel-order" data-id="' + MN.esc(o.id) + '">إلغاء الطلب</button>' : '')
          + '</div></article>';
      }).join('');

      list.querySelectorAll('.cancel-order').forEach(button => button.addEventListener('click', async () => {
        if (!confirm('هل تريد إلغاء هذا الطلب؟ سيتم إعادة الكميات المتاحة للمخزون.')) return;
        button.disabled = true;
        try {
          const res = await MN.req('/api/my-orders/' + encodeURIComponent(button.dataset.id), {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({})
          });
          if (!res.data.ok) {
            MN.toast(res.data.error === 'CANNOT_CANCEL_AFTER_SHIPPING' ? 'لا يمكن إلغاء الطلب بعد الشحن.' : (res.data.error === 'ORDER_CONFLICT' ? 'تم تحديث حالة الطلب — حدّث الصفحة.' : 'تعذر إلغاء الطلب.'), true);
            button.disabled = false; load(); return;
          }
          MN.toast('تم إلغاء الطلب وإعادة المخزون.');
          load();
        } catch (e) { MN.toast('تعذر الاتصال بالخادم.', true); button.disabled = false; }
      }));
    } catch (e) {
      list.innerHTML = '<div class="empty-state"><h3>تعذر التحميل</h3><button type="button" class="btn btn-outline btn-sm" data-retry style="margin-top:12px">حاول مرة أخرى</button></div>';
    }
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-retry]')) load(); });
  await load();
})();
