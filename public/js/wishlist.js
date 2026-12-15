(async () => {
  const grid = document.getElementById("grid");
  try {
    const me = await MN.me();
    if (!me || !me.user) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>سجّل دخولك</h3><p>لحفظ القطع المفضلة تحتاج إلى حساب</p><a href="/login.html" class="btn btn-outline" style="margin-top:20px">تسجيل الدخول</a></div>`;
      return;
    }
    const r = await fetch("/api/wishlist", { cache: "no-store" });
    const d = await r.json();
    const list = d.products || d.items || [];
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>لا توجد مفضلات بعد</h3><a href="/collections.html" class="btn btn-outline" style="margin-top:20px">تصفح المجموعة</a></div>`;
      return;
    }
    grid.innerHTML = list.map(p => MN.productCard(p)).join("");
  } catch {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><p>تعذر التحميل</p><button type="button" class="btn btn-outline btn-sm" data-retry>حاول مرة أخرى</button></div>`;
  }
})();
