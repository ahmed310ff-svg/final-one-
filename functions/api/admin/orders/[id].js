import { json, readBody } from "../../../../lib/auth.js";

const STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];

export async function onRequestGet({ params, env }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const order = await env.DB.prepare(
      "SELECT id, user_id, customer_name, phone, address, subtotal, shipping, total, status, created_at FROM orders WHERE id = ?"
    ).bind(id).first();
    if (!order) return json({ ok: false, error: "NOT_FOUND" }, 404);
    const { results: items } = await env.DB.prepare(
      "SELECT product_id, name, price, qty, size, color FROM order_items WHERE order_id = ?"
    ).bind(id).all();
    return json({ ok: true, order, items: items || [] });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost({ params, request, env }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const body = await readBody(request);
    if (!body || !STATUSES.includes(body.status)) return json({ ok: false, error: "BAD_STATUS" }, 400);
    await env.DB.prepare("UPDATE orders SET status = ? WHERE id = ?").bind(body.status, id).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
