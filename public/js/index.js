(async () => {
  try {
    const products = await MN.products();
    const featured = products.slice(0, 4);
    const newer = products.slice(0, 8);
    document.getElementById("featuredGrid").innerHTML = featured.map(p => MN.productCard(p)).join("") || '<div class="empty-state"><p>لا توجد منتجات حالياً</p></div>';
    document.getElementById("newGrid").innerHTML = newer.map(p => MN.productCard(p)).join("");
  } catch (e) {
    document.getElementById("featuredGrid").innerHTML = '<div class="empty-state"><p>تعذر تحميل المنتجات</p></div>';
  }
})();
