(async () => {
  const grid = document.getElementById("grid");
  const catChips = document.getElementById("catChips");
  const searchInput = document.getElementById("searchInput");
  let products = [];
  let activeCat = "";

  try {
    products = await MN.products();
  } catch {
    grid.innerHTML = '<div class="empty-state"><h3>تعذر التحميل</h3><p>حاول مرة أخرى لاحقاً</p></div>';
    return;
  }

  const cats = [...new Set(products.map(p => p.c).filter(Boolean))];
  catChips.innerHTML = cats.map(c => `<div class="filter-chip" data-cat="${MN.esc(c)}">${MN.esc(({clothes:"ملابس",electronics:"إلكترونيات",acc:"إكسسوارات",home:"المنزل"})[String(c).toLowerCase()]||c)}</div>`).join("");

  function draw() {
    const q = MN.normalizeSearch(searchInput.value);
    let list = products;
    if (activeCat) list = list.filter(p => p.c === activeCat);
    if (q) list = list.filter(p =>
      MN.normalizeSearch(p.ar).includes(q) ||
      MN.normalizeSearch(p.en).includes(q) ||
      MN.normalizeSearch(p.c).includes(q)
    );
    grid.innerHTML = list.length
      ? list.map(p => MN.productCard(p)).join("")
      : '<div class="empty-state"><h3>لا توجد نتائج</h3><p>جرّب كلمة بحث أخرى أو غيّر التصنيف</p></div>';
  }

  document.querySelector(".filters").addEventListener("click", e => {
    const chip = e.target.closest("[data-cat]");
    if (!chip) return;
    activeCat = chip.dataset.cat;
    document.querySelectorAll(".filter-chip").forEach(c => c.classList.toggle("active", c === chip));
    draw();
  });
  searchInput.addEventListener("input", draw);
  draw();
})();
