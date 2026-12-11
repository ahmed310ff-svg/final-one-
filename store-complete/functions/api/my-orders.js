import { json, getUser } from "../../lib/auth.js";

export async function onRequestGet({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const { results: orders } = await env.DB.prepare(
      `SELECT id, customer_name, phone, address, governorate, subtotal, shipping, total, status, created_at
       FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(user.id).all();

    const list = [];
    for (const o of (orders || [])) {
      const { results: items } = await env.DB.prepare(
        "SELECT name, price, qty, size, color FROM order_items WHERE order_id = ?"
      ).bind(o.id).all();
      list.push({ ...o, items: items || [] });
    }
    return json({ ok: true, orders: list });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
