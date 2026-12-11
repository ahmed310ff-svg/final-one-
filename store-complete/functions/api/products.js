import { json } from "../../lib/auth.js";
import { normalizeVariants, totalStockFromVariants, colorNames } from "../../lib/variants.js";

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, name_ar AS ar, name_en AS en, category AS c, price AS p, discount AS d,
              emoji AS e, bg_color AS bg, stock, sizes, colors,
              image_url AS img, images, description_ar AS desc_ar, description_en AS desc_en,
              rating_avg AS rating, reviews_count AS reviews, variants
       FROM products WHERE active = 1 ORDER BY id`
    ).all();

    const products = (results || []).map(r => {
      let sizes = [], colors = [], images = [];
      try { sizes = JSON.parse(r.sizes || "[]"); } catch (e) {}
      try { colors = JSON.parse(r.colors || "[]"); } catch (e) {}
      try { images = JSON.parse(r.images || "[]"); } catch (e) {}

      const variants = normalizeVariants(r.variants, colors, sizes, r.stock, images);
      const totalStock = totalStockFromVariants(variants);
      // إخفاء المنتجات النافدة تماماً
      if (totalStock <= 0 && Number(r.stock) <= 0) return null;

      const colorList = colorNames(variants);
      // صور العرض الرئيسية: أول صور من أول لون أو image_url
      const mainImages = (variants[0] && variants[0].images && variants[0].images.length)
        ? variants[0].images
        : (images.length ? images : (r.img ? [r.img] : []));
      const img = r.img || mainImages[0] || "";

      return {
        id: r.id, ar: r.ar, en: r.en, c: r.c, p: r.p, d: r.d,
        e: r.e, bg: r.bg,
        stock: totalStock || Number(r.stock) || 0,
        sizes, // للتوافق
        colors: colorList.length ? colorList : colors,
        variants,
        img, images: mainImages,
        desc_ar: r.desc_ar || "", desc_en: r.desc_en || "",
        rating: Number(r.rating) || 0, reviews: Number(r.reviews) || 0
      };
    }).filter(Boolean);

    return json({ ok: true, products });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
