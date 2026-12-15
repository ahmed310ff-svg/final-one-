import { json, readBody, getUser } from "../../lib/auth.js";

export async function onRequestGet({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const { results } = await env.DB.prepare(
      `SELECT w.product_id AS id, p.name_ar AS ar, p.name_en AS en, p.price AS p, p.discount AS d,
              p.emoji AS e, p.bg_color AS bg, p.image_url AS img, p.color_name AS color, p.group_key AS gkey, p.stock, p.active
       FROM wishlist w JOIN products p ON p.id = w.product_id
       WHERE w.user_id = ? AND p.active = 1 ORDER BY w.created_at DESC`
    ).bind(user.id).all();

    return json({ ok: true, items: results || [] });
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
    if (!productId) return json({ ok: false, error: "BAD_INPUT" }, 400);

    const product = await env.DB.prepare("SELECT id FROM products WHERE id = ? AND active = 1").bind(productId).first();
    if (!product) return json({ ok: false, error: "NOT_FOUND" }, 404);

    await env.DB.prepare(
      "INSERT OR IGNORE INTO wishlist (user_id, product_id, created_at) VALUES (?, ?, ?)"
    ).bind(user.id, productId, Date.now()).run();

    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const url = new URL(request.url);
    const productId = parseInt(url.searchParams.get("product_id") || "", 10);
    if (!productId) return json({ ok: false, error: "BAD_INPUT" }, 400);

    await env.DB.prepare("DELETE FROM wishlist WHERE user_id = ? AND product_id = ?")
      .bind(user.id, productId).run();

    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
