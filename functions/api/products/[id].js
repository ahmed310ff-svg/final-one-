import { json } from "../../../lib/auth.js";
import { normalizeVariants, totalStockFromVariants, colorNames } from "../../../lib/variants.js";

export async function onRequestGet({ env, params }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "NOT_FOUND" }, 404);

    const r = await env.DB.prepare(
      `SELECT id, name_ar AS ar, name_en AS en, category AS c, price AS p, discount AS d,
              emoji AS e, bg_color AS bg, stock, sizes, colors, active,
              image_url AS img, images, description_ar AS desc_ar, description_en AS desc_en,
              rating_avg AS rating, reviews_count AS reviews, variants
       FROM products WHERE id = ?`
    ).bind(id).first();

    if (!r || !r.active) return json({ ok: false, error: "NOT_FOUND" }, 404);

    let sizes = [], colors = [], images = [];
    try { sizes = JSON.parse(r.sizes || "[]"); } catch (e) {}
    try { colors = JSON.parse(r.colors || "[]"); } catch (e) {}
    try { images = JSON.parse(r.images || "[]"); } catch (e) {}

    const variants = normalizeVariants(r.variants, colors, sizes, r.stock, images);
    const totalStock = totalStockFromVariants(variants);
    const colorList = colorNames(variants);
    const mainImages = (variants[0] && variants[0].images && variants[0].images.length)
      ? variants[0].images
      : (images.length ? images : (r.img ? [r.img] : []));
    const img = mainImages[0] || r.img || "";

    const { results: revs } = await env.DB.prepare(
      `SELECT rating, comment, created_at, user_id FROM reviews WHERE product_id = ? ORDER BY created_at DESC LIMIT 30`
    ).bind(id).all();

    return json({
      ok: true,
      product: {
        id: r.id, ar: r.ar, en: r.en, c: r.c, p: r.p, d: r.d,
        e: r.e, bg: r.bg,
        stock: totalStock || Number(r.stock) || 0,
        sizes, colors: colorList.length ? colorList : colors,
        variants,
        img, images: mainImages,
        desc_ar: r.desc_ar || "", desc_en: r.desc_en || "",
        rating: Number(r.rating) || 0, reviews: Number(r.reviews) || 0
      },
      reviews: (revs || []).map(x => ({
        rating: x.rating,
        comment: x.comment || "",
        created_at: x.created_at,
        user: String(x.user_id || "").slice(0, 3) + "****" + String(x.user_id || "").slice(-2),
        verified: true
      }))
    });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
