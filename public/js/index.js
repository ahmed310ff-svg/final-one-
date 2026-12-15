(async () => {
  const featuredGrid = document.getElementById("featuredGrid");
  const newGrid = document.getElementById("newGrid");

  async function load() {
    try {
      const products = await MN.products();
      const inStock = products.filter(p => Number(p.stock || 0) > 0);
      const featuredPool = inStock.length ? inStock : products;
      const featured = [...featuredPool]
        .sort((a, b) => (Number(b.rating || 0) - Number(a.rating || 0)) || (Number(b.reviews || 0) - Number(a.reviews || 0)))
        .slice(0, 4);
      const newer = [...products].sort((a, b) => Number(b.id || 0) - Number(a.id || 0)).slice(0, 8);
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
