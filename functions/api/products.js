import { json } from "../../lib/auth.js";
import { normalizeVariants, totalStockFromVariants, colorNames } from "../../lib/variants.js";

const DEFAULTS = {
  name_ar: "''", name_en: "''", category: "''", price: "0", discount: "0",
  emoji: "'🛍️'", bg_color: "'#e8e1d8'", stock: "0", sizes: "'[]'",
  colors: "'[]'", image_url: "''", images: "'[]'", description_ar: "''",
  description_en: "''", rating_avg: "0", reviews_count: "0", variants: "'[]'",
  group_key: "''", color_name: "''", color_hex: "''"
};

function parseArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function onRequestGet({ env }) {
  try {
    const info = await env.DB.prepare("PRAGMA table_info(products)").all();
    const columns = new Set((info.results || []).map(c => c.name));
    if (!columns.has("id")) throw new Error("products table is missing id");

    const fields = Object.entries(DEFAULTS).map(([column, fallback]) =>
      `${columns.has(column) ? column : fallback} AS ${column}`
    );
    const activeFilter = columns.has("active") ? " WHERE active = 1" : "";
    const { results } = await env.DB.prepare(
      `SELECT id, ${fields.join(", ")} FROM products${activeFilter} ORDER BY id`
    ).all();

    const products = (results || []).map(r => {
      const sizes = parseArray(r.sizes);
      const colors = parseArray(r.colors);
      const images = parseArray(r.images);
      const variants = normalizeVariants(r.variants, colors, sizes, r.stock, images);
      const totalStock = totalStockFromVariants(variants);

      if (totalStock <= 0 && Number(r.stock) <= 0) return null;

      const colorList = colorNames(variants);
      const primaryColor = r.color_name || colorList[0] || "";
      const primaryHex = r.color_hex || (variants[0] && variants[0].hex) || "";
      const mainImages = (variants[0] && variants[0].images && variants[0].images.length)
        ? variants[0].images
        : (images.length ? images : (r.image_url ? [r.image_url] : []));
      const image = mainImages[0] || r.image_url || "";
      const group_key = String(r.group_key || "").trim() || ("solo-" + r.id);

      return {
        id: r.id, ar: r.name_ar, en: r.name_en, c: r.category,
        p: Number(r.price) || 0, d: Number(r.discount) || 0,
        e: r.emoji || "🛍️", bg: r.bg_color || "#e8e1d8",
        stock: totalStock || Number(r.stock) || 0,
        sizes, colors: colorList.length ? colorList : colors,
        variants, img: image, images: mainImages,
        desc_ar: r.description_ar || "", desc_en: r.description_en || "",
        rating: Number(r.rating_avg) || 0,
        reviews: Number(r.reviews_count) || 0,
        group_key,
        color_name: primaryColor,
        color_hex: primaryHex
      };
    }).filter(Boolean);

    return json({ ok: true, products });
  } catch (e) {
    console.error("GET /api/products failed:", e);
    return json({ ok: false, error: "PRODUCTS_LOAD_FAILED" }, 500);
  }
}
