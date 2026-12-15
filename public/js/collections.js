(async () => {
  const grid = document.getElementById("grid");
  const catChips = document.getElementById("catChips");
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");

  let products = [];
  let activeCat = "";
  let debounceTimer = null;

  const CAT_LABELS = { clothes: "ملابس", electronics: "إلكترونيات", acc: "إكسسوارات", home: "المنزل" };
  const catLabel = c => CAT_LABELS[String(c).toLowerCase()] || c;

  function syncUrl() {
    const params = new URLSearchParams();
    if (activeCat) params.set("cat", activeCat);
    const q = searchInput.value.trim();
    if (q) params.set("q", q);
    if (sortSelect && sortSelect.value && sortSelect.value !== "featured") params.set("sort", sortSelect.value);
    const query = params.toString();
    history.replaceState(null, "", location.pathname + (query ? "?" + query : ""));
  }

  function sortList(list) {
    const mode = sortSelect ? sortSelect.value : "featured";
    const priceOf = p => MN.price(p);
    switch (mode) {
      case "price-asc": return [...list].sort((a, b) => priceOf(a) - priceOf(b));
      case "price-desc": return [...list].sort((a, b) => priceOf(b) - priceOf(a));
      case "rating": return [...list].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
      case "newest": return [...list].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
      default: return list;
    }
  }

  function draw() {
    const q = MN.normalizeSearch(searchInput.value);
    let list = products;
    if (activeCat) list = list.filter(p => p.c === activeCat);
    if (q) {
      list = list.filter(p =>
        MN.normalizeSearch(p.ar).includes(q) ||
        MN.normalizeSearch(p.en).includes(q) ||
        MN.normalizeSearch(p.c).includes(q)
      );
    }
    list = sortList(list);
    grid.innerHTML = list.length
      ? list.map(p => MN.productCard(p)).join("")
      : '<div class="empty-state"><h3>لا توجد نتائج</h3><p>جرّب كلمة بحث أخرى أو غيّر التصنيف</p></div>';
    syncUrl();
  }

  async function loadProducts() {
    try {
      products = await MN.products();
    } catch {
      grid.innerHTML = '<div class="empty-state"><h3>تعذر التحميل</h3><p>حاول مرة أخرى لاحقاً</p><button type="button" class="btn btn-outline btn-sm" data-retry>حاول مرة أخرى</button></div>';
      return false;
    }

    const cats = [...new Set(products.map(p => p.c).filter(Boolean))];
    catChips.innerHTML = cats.map(c =>
      `<button type="button" class="filter-chip" data-cat="${MN.esc(c)}" aria-pressed="false">${MN.esc(catLabel(c))}</button>`
    ).join("");

    const params = new URLSearchParams(location.search);
    activeCat = params.get("cat") || "";
    if (params.has("q")) searchInput.value = params.get("q") || "";
    if (sortSelect && params.has("sort")) sortSelect.value = params.get("sort") || "featured";

    document.querySelectorAll(".filter-chip").forEach(chip => {
      const isActive = chip.dataset.cat === activeCat;
      chip.classList.toggle("active", isActive);
      chip.setAttribute("aria-pressed", String(isActive));
    });

    draw();
    return true;
  }

  document.querySelector(".filters").addEventListener("click", e => {
    const chip = e.target.closest("[data-cat]");
    if (!chip) return;
    activeCat = chip.dataset.cat;
    document.querySelectorAll(".filter-chip").forEach(c => {
      const isActive = c === chip;
      c.classList.toggle("active", isActive);
      c.setAttribute("aria-pressed", String(isActive));
    });
    draw();
  });

  searchInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(draw, 180);
  });

  if (sortSelect) sortSelect.addEventListener("change", draw);

  document.addEventListener("click", e => {
    if (e.target.closest("[data-retry]")) loadProducts();
  });

  await loadProducts();
})();
