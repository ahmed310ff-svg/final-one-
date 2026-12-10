import { json, readBody, getUser } from "../../lib/auth.js";

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const productId = parseInt(url.searchParams.get("product_id"), 10);
    if (!productId) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const { results } = await env.DB.prepare(
      `SELECT rating, comment, created_at, user_id FROM reviews WHERE product_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(productId).all();

    return json({
      ok: true,
      reviews: (results || []).map(x => ({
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

export async function onRequestPost({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const productId = parseInt(body.product_id, 10);
    const rating = parseInt(body.rating, 10);
    const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 500) : "";

    if (!productId || rating < 1 || rating > 5) {
      return json({ ok: false, error: "BAD_INPUT" }, 400);
    }

    const product = await env.DB.prepare("SELECT id FROM products WHERE id = ? AND active = 1").bind(productId).first();
    if (!product) return json({ ok: false, error: "NOT_FOUND" }, 404);

    // must have ordered this product before
    const bought = await env.DB.prepare(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'cancelled' LIMIT 1`
    ).bind(user.id, productId).first();
    if (!bought) return json({ ok: false, error: "MUST_PURCHASE" }, 403);

    await env.DB.prepare(
      `INSERT INTO reviews (product_id, user_id, rating, comment, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(product_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = excluded.created_at`
    ).bind(productId, user.id, rating, comment, Date.now()).run();

    // recalculate average
    const agg = await env.DB.prepare(
      "SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE product_id = ?"
    ).bind(productId).first();

    await env.DB.prepare(
      "UPDATE products SET rating_avg = ?, reviews_count = ? WHERE id = ?"
    ).bind(Number(agg.avg_r) || 0, Number(agg.cnt) || 0, productId).run();

    return json({ ok: true, rating_avg: Number(agg.avg_r) || 0, reviews_count: Number(agg.cnt) || 0 });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
