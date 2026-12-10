import { json } from "../../lib/auth.js";

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, name_ar AS ar, name_en AS en, category AS c, price AS p, discount AS d,
              emoji AS e, bg_color AS bg, stock, sizes, colors,
              image_url AS img, images, description_ar AS desc_ar, description_en AS desc_en,
              rating_avg AS rating, reviews_count AS reviews
       FROM products WHERE active = 1 AND stock > 0 ORDER BY id`
    ).all();
    const products = (results || []).map(r => {
      let sizes = [], colors = [], images = [];
      try { sizes = JSON.parse(r.sizes || "[]"); } catch(e) {}
      try { colors = JSON.parse(r.colors || "[]"); } catch(e) {}
      try { images = JSON.parse(r.images || "[]"); } catch(e) {}
      const img = r.img || (images[0] || "");
      return {
        id: r.id, ar: r.ar, en: r.en, c: r.c, p: r.p, d: r.d,
        e: r.e, bg: r.bg, stock: r.stock, sizes, colors,
        img, images, desc_ar: r.desc_ar || "", desc_en: r.desc_en || "",
        rating: Number(r.rating) || 0, reviews: Number(r.reviews) || 0
      };
    });
    return json({ ok: true, products });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
