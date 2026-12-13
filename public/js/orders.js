(async () => {
  const list = document.getElementById("list");
  try {
    const me = await MN.me();
    if (!me || !me.user) {
      list.innerHTML = `<div class="empty-state"><h3>سجّل دخولك</h3><a href="/login.html" class="btn btn-outline" style="margin-top:20px">تسجيل الدخول</a></div>`;
      return;
    }
    const r = await fetch("/api/my-orders", { cache: "no-store" });
    const d = await r.json();
    const orders = d.orders || [];
    if (!orders.length) {
      list.innerHTML = `<div class="empty-state"><h3>لا توجد طلبات بعد</h3><a href="/collections.html" class="btn btn-outline" style="margin-top:20px">ابدأ التسوق</a></div>`;
      return;
    }
    list.innerHTML = orders.map(o => `
      <div style="border:1px solid var(--line);padding:24px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap">
        <div>
          <div style="font-size:13px;color:var(--muted);margin-bottom:6px">طلب #${MN.esc(o.id || o.order_id)}</div>
          <div style="font-family:var(--font-serif);font-size:18px">${MN.money(o.total || o.amount || 0)}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:6px">${MN.esc(({pending:'تم استلام الطلب',confirmed:'تم تأكيد الطلب',processing:'قيد التجهيز',shipped:'تم الشحن',out_for_delivery:'خرج للتوصيل',delivered:'تم التسليم',cancelled:'ملغي'})[o.status] || o.status || 'قيد المعالجة')} · ${MN.esc(o.created_at || '')}</div>
        </div>
        <a href="/track.html?order=${encodeURIComponent(o.id || o.order_id)}" class="btn btn-outline btn-sm">تتبع</a>
      </div>
    `).join("");
  } catch {
    list.innerHTML = `<div class="empty-state"><p>تعذر التحميل</p></div>`;
  }
})();
