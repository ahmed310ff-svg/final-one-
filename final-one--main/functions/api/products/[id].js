import { json } from "../../../lib/auth.js";
import { groupForStore, PRODUCT_COLUMNS } from "../../../lib/products.js";

// تفاصيل منتج: يقبل id أي لون داخل المجموعة ويرجع المجموعة كاملة + تقييمات المجموعة.
export async function onRequestGet({ env, params }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "NOT_FOUND" }, 404);

    const seed = await env.DB.prepare("SELECT group_key FROM products WHERE id = ?").bind(id).first();
    if (!seed) return json({ ok: false, error: "NOT_FOUND" }, 404);

    const { results } = await env.DB.prepare(
      `SELECT ${PRODUCT_COLUMNS} FROM products WHERE group_key = ? AND active = 1 ORDER BY sort_order, id`
    ).bind(seed.group_key).all();
    const groups = groupForStore(results || []);
    if (!groups.length) return json({ ok: false, error: "NOT_FOUND" }, 404);
    const product = groups[0];
    if (product.colors.some(c => c.id === id)) product.id = id;

    const { results: revs } = await env.DB.prepare(
      `SELECT rating, comment, created_at, user_id FROM reviews
       WHERE product_id IN (SELECT id FROM products WHERE group_key = ?)
       ORDER BY created_at DESC LIMIT 30`
    ).bind(seed.group_key).all();

    return json({
      ok: true,
      product,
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
