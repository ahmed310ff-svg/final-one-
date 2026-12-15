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
    const formatOrderDate = value => { const n=Number(value); const d=new Date(Number.isFinite(n) ? (n < 1e12 ? n*1000 : n) : value); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'}); };
    list.innerHTML = orders.map(o => `
      <div style="border:1px solid var(--line);padding:24px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap">
        <div>
          <div style="font-size:13px;color:var(--muted);margin-bottom:6px">طلب #${MN.esc(o.tracking_code || o.id || o.order_id)}</div>
          <div style="font-family:var(--font-serif);font-size:18px">${MN.money(o.total || o.amount || 0)}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:6px">${MN.esc(({pending:'تم استلام الطلب',confirmed:'تم تأكيد الطلب',processing:'قيد التجهيز',shipped:'تم الشحن',out_for_delivery:'خرج للتوصيل',delivered:'تم التسليم',returned:'مرتجع',cancelled:'ملغي'})[o.status] || o.status || 'قيد المعالجة')} · ${MN.esc(formatOrderDate(o.created_at))}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><a href="/track.html?order=${encodeURIComponent(o.tracking_code || o.id || o.order_id)}" class="btn btn-outline btn-sm">تتبع</a>${["pending","confirmed","processing"].includes(o.status)?`<button type="button" class="btn btn-outline btn-sm cancel-order" data-id="${MN.esc(o.id)}">إلغاء الطلب</button>`:""}</div>
      </div>
    `).join("");
    list.querySelectorAll(".cancel-order").forEach(button => button.addEventListener("click", async () => {
      if (!confirm("هل تريد إلغاء هذا الطلب؟ سيتم إعادة الكميات المتاحة للمخزون.")) return;
      button.disabled = true;
      try {
        const response = await fetch(`/api/my-orders/${encodeURIComponent(button.dataset.id)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
        const result = await response.json();
        if (!response.ok || !result.ok) { MN.toast(result.error === "CANNOT_CANCEL_AFTER_SHIPPING" ? "لا يمكن إلغاء الطلب بعد الشحن." : "تعذر إلغاء الطلب.", true); button.disabled = false; return; }
        MN.toast("تم إلغاء الطلب وإعادة المخزون."); location.reload();
      } catch { MN.toast("تعذر الاتصال بالخادم.", true); button.disabled = false; }
    }));
  } catch {
    list.innerHTML = `<div class="empty-state"><p>تعذر التحميل</p><button type="button" class="btn btn-outline btn-sm" data-retry>حاول مرة أخرى</button></div>`;
  }
})();
