/**
 * نموذج المنتجات: كل لون = منتج مستقل (صف في جدول products).
 *
 *  - group_key : مفتاح يربط الألوان المتشابهة. المتجر يعرضها كلون واحد بخيارات ألوان،
 *                أما لوحة التحكم فتتعامل مع كل صف كمنتج كامل (سعر/مقاسات/مخزون/صور مستقلة).
 *  - size_stock: JSON object {"S":10,"M":5}. لو المنتج بلا مقاسات يكون "{}" والكمية في عمود stock.
 *  - stock     : إجمالي الكمية دائمًا (مجموع المقاسات أو الكمية العامة).
 */

const HEX_RE = /^#[0-9a-fA-F]{3,8}$/;
// لا نسمح بعلامات الاقتباس/الشرطة المائلة العكسية لأن اسم المقاس يُستخدم داخل مسار JSON في SQL
const SIZE_RE = /^[^"\\\u0000-\u001f]{1,12}$/;
const GROUP_RE = /^[A-Za-z0-9_-]{1,40}$/;

export const MAX_IMAGES = 12;

export function newGroupKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return "g" + Date.now().toString(36) + [...bytes].map(b => b.toString(16).padStart(2, "0")).join("");
}

export function safeUrl(u) {
  if (!u || typeof u !== "string") return "";
  const s = u.trim().slice(0, 500);
  if (!s) return "";
  return /^https?:\/\//i.test(s) || s.startsWith("/") ? s : "";
}

export function parseList(v, max = 30) {
  if (Array.isArray(v)) return v.map(x => String(x == null ? "" : x).trim()).filter(Boolean).slice(0, max);
  if (typeof v === "string" && v.trim()) {
    try {
      const a = JSON.parse(v);
      if (Array.isArray(a)) return a.map(x => String(x == null ? "" : x).trim()).filter(Boolean).slice(0, max);
    } catch (_) {}
    return v.split(/[,\n]/).map(x => x.trim()).filter(Boolean).slice(0, max);
  }
  return [];
}

export function cleanImages(v) {
  const out = [];
  for (const u of parseList(v, 40)) {
    const s = safeUrl(u);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= MAX_IMAGES) break;
  }
  return out;
}

/** تحويل size_stock (نص JSON أو object أو مصفوفة) إلى object نظيف {size: qty} */
export function parseSizeStock(v) {
  let src = v;
  if (typeof src === "string") {
    try { src = JSON.parse(src || "{}"); } catch (_) { src = {}; }
  }
  const out = {};
  if (Array.isArray(src)) {
    for (const it of src) {
      if (!it || typeof it !== "object") continue;
      const name = String(it.size ?? it.name ?? "").trim();
      if (name && SIZE_RE.test(name)) out[name] = Math.max(0, parseInt(it.stock ?? it.qty, 10) || 0);
    }
    return out;
  }
  if (src && typeof src === "object") {
    for (const [k, val] of Object.entries(src)) {
      const name = String(k).trim();
      if (name && SIZE_RE.test(name)) out[name] = Math.max(0, parseInt(val, 10) || 0);
    }
  }
  return out;
}

export const sumStock = map => Object.values(map || {}).reduce((a, n) => a + (Number(n) || 0), 0);

/** يرجع نص خطأ لو أسماء المقاسات المرسلة فيها شيء غير صالح */
export function findBadSize(v) {
  const keys = Array.isArray(v)
    ? v.map(x => String((x && (x.size ?? x.name)) ?? "").trim())
    : (v && typeof v === "object" ? Object.keys(v).map(k => k.trim()) : []);
  return keys.find(k => k && !SIZE_RE.test(k)) || null;
}

/**
 * قراءة وتنظيف بيانات المنتج القادمة من الداشبورد (إنشاء/تعديل).
 * يرجع {error} أو {value}
 */
export function readProductInput(body, existing = null) {
  const has = k => Object.prototype.hasOwnProperty.call(body, k);
  const pick = (k, fallback) => (has(k) ? body[k] : (existing ? existing[k] : fallback));

  const name_ar = String(pick("name_ar", "") || "").trim().slice(0, 100);
  const name_en = String(pick("name_en", "") || "").trim().slice(0, 100);
  const category = String(pick("category", "") || "").trim().slice(0, 40);
  const price = parseInt(pick("price", 0), 10);
  const discount = Math.max(0, Math.min(90, parseInt(pick("discount", 0), 10) || 0));
  const emoji = String(pick("emoji", "🛍️") || "🛍️").slice(0, 8);
  const bgRaw = pick("bg_color", "#e8e1d8");
  const bg_color = HEX_RE.test(bgRaw || "") ? bgRaw : "#e8e1d8";
  const activeRaw = pick("active", 1);
  const active = activeRaw === 0 || activeRaw === false || activeRaw === "0" ? 0 : 1;
  const color_name = String(pick("color_name", "") || "").trim().slice(0, 40);
  const hexRaw = pick("color_hex", "");
  const color_hex = HEX_RE.test(hexRaw || "") ? hexRaw : "";
  const description_ar = String(pick("description_ar", "") || "").trim().slice(0, 2000);
  const description_en = String(pick("description_en", "") || "").trim().slice(0, 2000);
  const sort_order = Math.max(0, Math.min(9999, parseInt(pick("sort_order", 0), 10) || 0));

  let group_key = has("group_key") ? String(body.group_key || "").trim() : (existing ? existing.group_key : "");
  if (group_key && !GROUP_RE.test(group_key)) return { error: "BAD_GROUP" };

  if (!name_ar || !name_en || !category) return { error: "MISSING_FIELDS" };
  if (!Number.isFinite(price) || price <= 0) return { error: "BAD_PRICE" };

  // الصور
  let images;
  if (has("images")) images = cleanImages(body.images);
  else images = existing ? cleanImages(existing.images) : [];
  let image_url = has("image_url") ? safeUrl(body.image_url) : (existing ? safeUrl(existing.image_url) : "");
  if (image_url && !images.includes(image_url)) images.unshift(image_url);
  images = images.slice(0, MAX_IMAGES);
  if (!image_url && images.length) image_url = images[0];

  // المقاسات والمخزون
  let size_stock, stock;
  if (has("size_stock") || has("sizes_map")) {
    const raw = has("size_stock") ? body.size_stock : body.sizes_map;
    const bad = findBadSize(typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch (_) { return {}; } })() : raw);
    if (bad) return { error: "BAD_SIZE_NAME", detail: bad };
    size_stock = parseSizeStock(raw);
  } else {
    size_stock = existing ? parseSizeStock(existing.size_stock) : {};
  }
  if (Object.keys(size_stock).length) {
    stock = sumStock(size_stock);
  } else {
    const rawStock = has("stock") ? body.stock : (existing ? existing.stock : 0);
    stock = Math.max(0, Math.min(1000000, parseInt(rawStock, 10) || 0));
  }

  return {
    value: {
      group_key, color_name, color_hex, name_ar, name_en, category, price, discount, emoji, bg_color,
      active, stock, size_stock: JSON.stringify(size_stock), image_url, images: JSON.stringify(images),
      description_ar, description_en, sort_order
    }
  };
}

/** صف DB (خام) → كائن للداشبورد */
export function adminRow(r) {
  const sizes = parseSizeStock(r.size_stock);
  return {
    id: r.id,
    group_key: r.group_key,
    color_name: r.color_name || "",
    color_hex: r.color_hex || "",
    name_ar: r.name_ar, name_en: r.name_en, category: r.category,
    price: r.price, discount: r.discount, emoji: r.emoji, bg_color: r.bg_color,
    active: r.active, stock: Number(r.stock) || 0,
    size_stock: sizes, has_sizes: Object.keys(sizes).length > 0,
    image_url: r.image_url || "", images: parseList(r.images, 40),
    description_ar: r.description_ar || "", description_en: r.description_en || "",
    rating_avg: r.rating_avg, reviews_count: r.reviews_count,
    sort_order: r.sort_order || 0, created_at: r.created_at
  };
}

/** صف DB → "لون" داخل منتج المتجر */
function publicColor(r) {
  const sizes = parseSizeStock(r.size_stock);
  const images = parseList(r.images, 40);
  const main = r.image_url || images[0] || "";
  const gallery = main ? [main, ...images.filter(u => u !== main)] : images;
  return {
    id: r.id,
    name: r.color_name || "",
    hex: r.color_hex || "",
    p: Number(r.price) || 0,
    d: Number(r.discount) || 0,
    stock: Math.max(0, Number(r.stock) || 0),
    sizes,
    has_sizes: Object.keys(sizes).length > 0,
    img: main,
    images: gallery
  };
}

/**
 * يجمّع صفوف المنتجات النشطة حسب group_key.
 * الناتج: منتج واحد لكل مجموعة، وبداخله colors[] (كل لون له سعره ومقاساته ومخزونه وصوره).
 */
export function groupForStore(rows) {
  const groups = new Map();
  for (const r of rows) {
    const key = r.group_key || ("row" + r.id);
    let g = groups.get(key);
    if (!g) { g = []; groups.set(key, g); }
    g.push(r);
  }
  const out = [];
  for (const [key, list] of groups) {
    list.sort((a, b) => (a.sort_order - b.sort_order) || (a.id - b.id));
    const colors = list.map(publicColor);
    const base = list[0];
    // اللون الافتراضي: أول لون متاح، وإلا أول لون
    const def = colors.find(c => c.stock > 0) || colors[0];
    out.push({
      key,
      id: def.id,
      ar: base.name_ar, en: base.name_en, c: base.category,
      e: base.emoji || "🛍️", bg: base.bg_color || "#e8e1d8",
      desc_ar: base.description_ar || "", desc_en: base.description_en || "",
      rating: Number(base.rating_avg) || 0,
      reviews: Number(base.reviews_count) || 0,
      stock: colors.reduce((a, c) => a + c.stock, 0),
      colors,
      // حقول مختصرة للون الافتراضي (للتوافق مع الفرز/الفلترة)
      p: def.p, d: def.d, img: def.img
    });
  }
  out.sort((a, b) => Math.min(...a.colors.map(c => c.id)) - Math.min(...b.colors.map(c => c.id)));
  return out;
}

export const PRODUCT_COLUMNS =
  "id, group_key, color_name, color_hex, name_ar, name_en, category, price, discount, emoji, bg_color, active, stock, size_stock, image_url, images, description_ar, description_en, rating_avg, reviews_count, sort_order, created_at";

/* ---------- المخزون (عمليات ذرّية داخل SQL لمنع البيع الزائد) ---------- */

const sizePath = size => '$."' + size + '"';

/** يرجع prepared statement يخصم الكمية فقط إن كانت متاحة. changes=0 تعني نفاد/تعارض. */
export function reserveStatement(db, row, size, qty) {
  if (size) {
    const path = sizePath(size);
    return db.prepare(
      `UPDATE products SET
         size_stock = json_set(size_stock, ?1, json_extract(size_stock, ?1) - ?2),
         stock = stock - ?2
       WHERE id = ?3 AND active = 1 AND json_extract(size_stock, ?1) >= ?2`
    ).bind(path, qty, row.id);
  }
  return db.prepare(
    "UPDATE products SET stock = stock - ?1 WHERE id = ?2 AND active = 1 AND size_stock = '{}' AND stock >= ?1"
  ).bind(qty, row.id);
}

/** حجز صارم يستخدم داخل DB.batch ذرّية؛ القيود/المشغلات ترفض أي مخزون سالب فتُلغى المعاملة كلها. */
export function reserveStrictStatement(db, row, size, qty) {
  if (size) {
    const path = sizePath(size);
    return db.prepare(`UPDATE products SET size_stock=json_set(size_stock, ?1, COALESCE(json_extract(size_stock, ?1), -1000000000)-?2), stock=stock-?2 WHERE id=?3 AND active=1`)
      .bind(path, qty, row.id);
  }
  return db.prepare("UPDATE products SET stock=stock-?1 WHERE id=?2 AND active=1 AND size_stock='{}'")
    .bind(qty, row.id);
}

/** إرجاع كمية للمخزون (إلغاء طلب / تراجع) */
export function releaseStatement(db, row, size, qty, guardOrderId = null, guardStatus = "cancelled") {
  const guard = guardOrderId == null
    ? ""
    : " AND EXISTS (SELECT 1 FROM orders WHERE id = ?4 AND status = ?5 AND stock_restored_at = 0)";
  const hasSizes = !!size && Object.keys(parseSizeStock(row && row.size_stock)).length > 0;
  if (hasSizes) {
    const path = sizePath(size);
    const sql = `UPDATE products SET
         size_stock = json_set(size_stock, ?1, COALESCE(json_extract(size_stock, ?1), 0) + ?2),
         stock = stock + ?2
       WHERE id = ?3${guard}`;
    return guardOrderId == null
      ? db.prepare(sql).bind(path, qty, row.id)
      : db.prepare(sql).bind(path, qty, row.id, guardOrderId, guardStatus);
  }
  const sql = `UPDATE products SET stock = stock + ?1 WHERE id = ?2${guardOrderId == null ? "" : " AND EXISTS (SELECT 1 FROM orders WHERE id = ?3 AND status = ?4 AND stock_restored_at = 0)"}`;
  return guardOrderId == null
    ? db.prepare(sql).bind(qty, row.id)
    : db.prepare(sql).bind(qty, row.id, guardOrderId, guardStatus);
}

/** كمية متاحة لمقاس معين في صف منتج (null لو المقاس غير صالح لهذا المنتج) */
export function availableFor(row, size) {
  const map = parseSizeStock(row.size_stock);
  const keys = Object.keys(map);
  if (keys.length) {
    if (!size || !Object.prototype.hasOwnProperty.call(map, size)) return null;
    return Math.max(0, map[size]);
  }
  if (size) return null;
  return Math.max(0, Number(row.stock) || 0);
}

/** يتحقق من قواعد المجموعة: اسم لون غير مكرر، ومطلوب لو المجموعة فيها أكثر من منتج */
export async function checkGroupRules(env, groupKey, colorName, selfId) {
  const others = await env.DB.prepare(
    "SELECT id, color_name FROM products WHERE group_key = ? AND id != ?"
  ).bind(groupKey, selfId || 0).all();
  const list = others.results || [];
  if (list.length && !colorName) return "COLOR_REQUIRED";
  if (colorName && list.some(r => (r.color_name || "").trim().toLowerCase() === colorName.trim().toLowerCase())) return "DUPLICATE_COLOR";
  return null;
}

