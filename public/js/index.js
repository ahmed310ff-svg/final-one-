(async () => {
  const featuredGrid = document.getElementById("featuredGrid");
  const newGrid = document.getElementById("newGrid");

  async function load() {
    try {
      const products = await MN.products();
      const featured = products.slice(0, 4);
      const newer = products.slice(0, 8);
      featuredGrid.innerHTML = featured.map(p => MN.productCard(p)).join("")
        || '<div class="empty-state"><p>لا توجد منتجات حالياً</p></div>';
      newGrid.innerHTML = newer.map(p => MN.productCard(p)).join("");
    } catch (e) {
      featuredGrid.innerHTML = '<div class="empty-state"><p>تعذر تحميل المنتجات</p><button type="button" class="btn btn-outline btn-sm" data-retry>حاول مرة أخرى</button></div>';
      newGrid.innerHTML = "";
    }
  }

  document.addEventListener("click", e => {
    if (e.target.closest("[data-retry]")) load();
  });
  await load();
})();
