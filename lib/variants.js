/**
 * مساعدات متغيرات المنتج (ألوان مستقلة + مقاسات + مخزون + صور)
 * الشكل الموحّد:
 * [
 *   {
 *     name: "أسود",
 *     hex: "#111111",          // اختياري
 *     images: ["url1","url2"],
 *     sizes: { "S": 10, "M": 5, "L": 0 }   // أو مصفوفة [{size,stock}]
 *   }
 * ]
 */

export function safeParseJson(v, fallback = []) {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    try {
      const a = JSON.parse(v || "[]");
      return Array.isArray(a) ? a : fallback;
    } catch (e) {}
  }
  return fallback;
}

/** تحويل sizes سواء كانت object أو array إلى object {size: stock} */
export function normalizeSizesMap(sizes) {
  if (!sizes) return {};
  if (Array.isArray(sizes)) {
    const m = {};
    for (const s of sizes) {
      if (typeof s === "string") m[s] = 0;
      else if (s && typeof s === "object") {
        const name = String(s.size || s.name || "").trim();
        if (name) m[name] = Math.max(0, parseInt(s.stock, 10) || 0);
      }
    }
    return m;
  }
  if (typeof sizes === "object") {
    const m = {};
    for (const [k, v] of Object.entries(sizes)) {
      const name = String(k).trim();
      if (name) m[name] = Math.max(0, parseInt(v, 10) || 0);
    }
    return m;
  }
  return {};
}

/**
 * تطبيع قائمة variants من أي شكل قديم أو جديد
 * يدعم أيضاً التحويل من colors[] + sizes[] + stock القديم
 */
export function normalizeVariants(rawVariants, fallbackColors = [], fallbackSizes = [], fallbackStock = 0, fallbackImages = []) {
  let list = safeParseJson(rawVariants, null);

  // لو variants موجودة وصحيحة
  if (Array.isArray(list) && list.length > 0 && list.some(v => v && (v.name || v.color))) {
    return list.map((v, idx) => {
      const name = String(v.name || v.color || `لون ${idx + 1}`).trim().slice(0, 40);
      const hex = typeof v.hex === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v.hex) ? v.hex : "";
      let images = safeParseJson(v.images, []);
      images = images.map(u => String(u || "").trim()).filter(u => /^https?:\/\//i.test(u) || u.startsWith("/")).slice(0, 12);
      const sizes = normalizeSizesMap(v.sizes);
      return { name, hex, images, sizes };
    }).filter(v => v.name);
  }

  // fallback من النظام القديم: colors + sizes مشتركة + stock مشترك
  const colors = safeParseJson(fallbackColors, []).map(c => String(c).trim()).filter(Boolean);
  const sizesArr = safeParseJson(fallbackSizes, []).map(s => String(s).trim()).filter(Boolean);
  const images = safeParseJson(fallbackImages, []).map(u => String(u || "").trim()).filter(Boolean);
  const totalStock = Math.max(0, parseInt(fallbackStock, 10) || 0);

  if (!colors.length) {
    // منتج بدون ألوان: لون افتراضي واحد
    const sizes = {};
    if (sizesArr.length) {
      const per = Math.floor(totalStock / sizesArr.length) || 0;
      let remain = totalStock;
      sizesArr.forEach((sz, i) => {
        const q = i === sizesArr.length - 1 ? remain : per;
        sizes[sz] = Math.max(0, q);
        remain -= q;
      });
    } else {
      sizes[""] = totalStock; // مقاس فارغ = كمية عامة
    }
    return [{ name: "", hex: "", images, sizes }];
  }

  // توزيع المخزون بالتساوي تقريباً على الألوان ثم المقاسات
  const perColor = Math.floor(totalStock / colors.length) || 0;
  let remainTotal = totalStock;
  return colors.map((name, ci) => {
    const colorStock = ci === colors.length - 1 ? remainTotal : perColor;
    remainTotal -= colorStock;
    const sizes = {};
    if (sizesArr.length) {
      const per = Math.floor(colorStock / sizesArr.length) || 0;
      let rem = colorStock;
      sizesArr.forEach((sz, i) => {
        const q = i === sizesArr.length - 1 ? rem : per;
        sizes[sz] = Math.max(0, q);
        rem -= q;
      });
    } else {
      sizes[""] = colorStock;
    }
    return {
      name,
      hex: "",
      images: ci === 0 ? images : [], // الصور القديمة تذهب للون الأول
      sizes
    };
  });
}

/** إجمالي المخزون من variants */
export function totalStockFromVariants(variants) {
  let total = 0;
  for (const v of variants || []) {
    const sizes = normalizeSizesMap(v.sizes);
    for (const q of Object.values(sizes)) total += Math.max(0, Number(q) || 0);
  }
  return total;
}

/** جلب مخزون مقاس معين في لون معين */
export function getVariantStock(variants, colorName, sizeName) {
  const color = String(colorName || "").trim();
  const size = String(sizeName || "").trim();
  for (const v of variants || []) {
    if (String(v.name || "").trim() === color) {
      const sizes = normalizeSizesMap(v.sizes);
      if (size in sizes) return Math.max(0, Number(sizes[size]) || 0);
      // لو المقاس فارغ والمنتج بدون مقاسات
      if (!size && Object.keys(sizes).length === 1 && "" in sizes) return Math.max(0, Number(sizes[""]) || 0);
      return 0;
    }
  }
  // منتج بدون ألوان (name="")
  if (!color) {
    for (const v of variants || []) {
      if (!v.name) {
        const sizes = normalizeSizesMap(v.sizes);
        if (size in sizes) return Math.max(0, Number(sizes[size]) || 0);
        if (!size && "" in sizes) return Math.max(0, Number(sizes[""]) || 0);
      }
    }
  }
  return 0;
}

/**
 * خصم كمية من variant محدد وإرجاع النسخة الجديدة + الإجمالي الجديد
 * يرجع null لو المخزون غير كافٍ
 */
export function deductVariantStock(variants, colorName, sizeName, qty) {
  const list = JSON.parse(JSON.stringify(variants || [])); // deep clone
  const color = String(colorName || "").trim();
  const size = String(sizeName || "").trim();
  const need = Math.max(1, parseInt(qty, 10) || 1);

  for (const v of list) {
    const vName = String(v.name || "").trim();
    if (vName === color || (!color && !vName)) {
      const sizes = normalizeSizesMap(v.sizes);
      const key = size in sizes ? size : ("" in sizes ? "" : null);
      if (key === null) return null;
      const available = Math.max(0, Number(sizes[key]) || 0);
      if (available < need) return null;
      sizes[key] = available - need;
      v.sizes = sizes;
      return {
        variants: list,
        totalStock: totalStockFromVariants(list)
      };
    }
  }
  return null;
}

/** قائمة أسماء الألوان من variants */
export function colorNames(variants) {
  return (variants || []).map(v => String(v.name || "").trim()).filter(Boolean);
}

/** قائمة المقاسات المتاحة للون معين (التي stock > 0 أو كل المقاسات) */
export function sizesForColor(variants, colorName, onlyInStock = false) {
  const color = String(colorName || "").trim();
  for (const v of variants || []) {
    if (String(v.name || "").trim() === color || (!color && !v.name)) {
      const sizes = normalizeSizesMap(v.sizes);
      return Object.entries(sizes)
        .filter(([, q]) => !onlyInStock || q > 0)
        .map(([s]) => s)
        .filter(s => s !== ""); // تجاهل المفتاح الفارغ في العرض
    }
  }
  return [];
}

/** Restore inventory for a previously accepted order line. */
export function restoreVariantStock(variants, colorName, sizeName, qty) {
  const list = JSON.parse(JSON.stringify(variants || []));
  const color = String(colorName || "").trim();
  const size = String(sizeName || "").trim();
  const amount = Math.max(1, parseInt(qty, 10) || 1);
  for (const v of list) {
    if (String(v.name || "").trim() === color || (!color && !String(v.name || "").trim())) {
      const sizes = normalizeSizesMap(v.sizes);
      const key = size in sizes ? size : ("" in sizes ? "" : null);
      if (key === null) return null;
      sizes[key] = Math.max(0, Number(sizes[key]) || 0) + amount;
      v.sizes = sizes;
      return { variants: list, totalStock: totalStockFromVariants(list) };
    }
  }
  return null;
}
