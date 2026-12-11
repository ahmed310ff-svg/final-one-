import { json, readBody } from "../../../lib/auth.js";
import { normalizeVariants, totalStockFromVariants } from "../../../lib/variants.js";

function parseJsonArr(v) {
  if (Array.isArray(v)) return v.map(x => String(x).trim()).filter(Boolean).slice(0, 30);
  if (typeof v === "string") {
    try {
      const a = JSON.parse(v);
      if (Array.isArray(a)) return a.map(x => String(x).trim()).filter(Boolean).slice(0, 30);
    } catch(e) {}
    return v.split(/[,\n]/).map(x => x.trim()).filter(Boolean).slice(0, 30);
  }
  return [];
}

function safeUrl(u) {
  if (!u || typeof u !== "string") return "";
  const s = u.trim().slice(0, 500);
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  return "";
}

/** قبول variants من الـ body بشكل مرن */
function parseVariantsInput(body) {
  if (Array.isArray(body.variants)) {
    return body.variants.map((v, idx) => {
      const name = String(v.name || v.color || "").trim().slice(0, 40);
      const hex = typeof v.hex === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v.hex) ? v.hex : "";
      let images = [];
      if (Array.isArray(v.images)) images = v.images.map(safeUrl).filter(Boolean).slice(0, 12);
      else if (typeof v.images === "string") images = parseJsonArr(v.images).map(safeUrl).filter(Boolean).slice(0, 12);

      let sizes = {};
      if (v.sizes && typeof v.sizes === "object" && !Array.isArray(v.sizes)) {
        for (const [k, val] of Object.entries(v.sizes)) {
          const sk = String(k).trim();
          // Empty key represents stock for a color that has no size options.
          sizes[sk] = Math.max(0, parseInt(val, 10) || 0);
        }
      } else if (Array.isArray(v.sizes)) {
        for (const s of v.sizes) {
          if (typeof s === "string") sizes[s.trim()] = 0;
          else if (s && s.size) sizes[String(s.size).trim()] = Math.max(0, parseInt(s.stock, 10) || 0);
        }
      }
      return { name, hex, images, sizes };
    }).filter(v => v.name || body.variants.length === 1);
  }
  return null;
}

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, name_ar, name_en, category, price, discount, emoji, bg_color, active, stock,
              sizes, colors, image_url, images, description_ar, description_en,
              rating_avg, reviews_count, created_at, variants
       FROM products ORDER BY id`
    ).all();
    const products = (results || []).map(r => {
      let sizes = [], colors = [], images = [];
      try { sizes = JSON.parse(r.sizes || "[]"); } catch(e) {}
      try { colors = JSON.parse(r.colors || "[]"); } catch(e) {}
      try { images = JSON.parse(r.images || "[]"); } catch(e) {}
      const variants = normalizeVariants(r.variants, colors, sizes, r.stock, images);
      const totalStock = totalStockFromVariants(variants);
      return {
        ...r,
        sizes, colors, images,
        variants,
        stock: totalStock || Number(r.stock) || 0
      };
    });
    return json({ ok: true, products });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const name_ar = String(body.name_ar || "").trim().slice(0, 100);
    const name_en = String(body.name_en || "").trim().slice(0, 100);
    const category = String(body.category || "").trim().slice(0, 40);
    const price = parseInt(body.price, 10);
    const discount = Math.max(0, Math.min(90, parseInt(body.discount, 10) || 0));
    const emoji = String(body.emoji || "🛍️").slice(0, 8);
    const bg_color = /^#[0-9a-fA-F]{3,8}$/.test(body.bg_color || "") ? body.bg_color : "#e8e1d8";
    const image_url = safeUrl(body.image_url);
    const images = JSON.stringify(parseJsonArr(body.images).map(safeUrl).filter(Boolean).slice(0, 10));
    const description_ar = String(body.description_ar || "").trim().slice(0, 2000);
    const description_en = String(body.description_en || "").trim().slice(0, 2000);

    if (!name_ar || !name_en || !category) return json({ ok: false, error: "MISSING_FIELDS" }, 400);
    if (!Number.isFinite(price) || price <= 0) return json({ ok: false, error: "BAD_PRICE" }, 400);

    let variants = parseVariantsInput(body);
    if (!variants || !variants.length) {
      // بناء من الحقول القديمة
      const sizes = parseJsonArr(body.sizes);
      const colors = parseJsonArr(body.colors);
      const stock = Math.max(0, parseInt(body.stock, 10) || 0);
      variants = normalizeVariants("[]", colors, sizes, stock, parseJsonArr(body.images));
    }
    const totalStock = totalStockFromVariants(variants);
    // للحفاظ على التوافق
    const colorNames = variants.map(v => v.name).filter(Boolean);
    const allSizes = new Set();
    variants.forEach(v => Object.keys(v.sizes || {}).forEach(s => s && allSizes.add(s)));

    const ins = await env.DB.prepare(
      `INSERT INTO products (name_ar, name_en, category, price, discount, emoji, bg_color, active, stock, sizes, colors,
        image_url, images, description_ar, description_en, variants, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      name_ar, name_en, category, price, discount, emoji, bg_color,
      totalStock,
      JSON.stringify([...allSizes]),
      JSON.stringify(colorNames),
      image_url, images, description_ar, description_en,
      JSON.stringify(variants),
      Date.now()
    ).run();

    return json({ ok: true, id: ins.meta.last_row_id });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
