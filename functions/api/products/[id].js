import { json } from "../../../lib/auth.js";

export async function onRequestGet({ env, params }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "NOT_FOUND" }, 404);

    const r = await env.DB.prepare(
      `SELECT id, name_ar AS ar, name_en AS en, category AS c, price AS p, discount AS d,
              emoji AS e, bg_color AS bg, stock, sizes, colors, active,
              image_url AS img, images, description_ar AS desc_ar, description_en AS desc_en,
              rating_avg AS rating, reviews_count AS reviews
       FROM products WHERE id = ?`
    ).bind(id).first();

    if (!r || !r.active) return json({ ok: false, error: "NOT_FOUND" }, 404);

    let sizes = [], colors = [], images = [];
    try { sizes = JSON.parse(r.sizes || "[]"); } catch(e) {}
    try { colors = JSON.parse(r.colors || "[]"); } catch(e) {}
    try { images = JSON.parse(r.images || "[]"); } catch(e) {}
    const img = r.img || (images[0] || "");

    const { results: revs } = await env.DB.prepare(
      `SELECT rating, comment, created_at, user_id FROM reviews WHERE product_id = ? ORDER BY created_at DESC LIMIT 30`
    ).bind(id).all();

    return json({
      ok: true,
      product: {
        id: r.id, ar: r.ar, en: r.en, c: r.c, p: r.p, d: r.d,
        e: r.e, bg: r.bg, stock: r.stock, sizes, colors,
        img, images, desc_ar: r.desc_ar || "", desc_en: r.desc_en || "",
        rating: Number(r.rating) || 0, reviews: Number(r.reviews) || 0
      },
      reviews: (revs || []).map(x => ({
        rating: x.rating,
        comment: x.comment || "",
        created_at: x.created_at,
        user: String(x.user_id || "").slice(0, 3) + "****" + String(x.user_id || "").slice(-2)
      }))
    });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
