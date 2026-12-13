import { json } from "../../../lib/auth.js";

const STATUSES = ["pending", "confirmed", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"];

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const page = Math.max(1, parseInt(url.searchParams.get("page"), 10) || 1);
    const limit = 30;
    const offset = (page - 1) * limit;

    let query = "SELECT id, user_id, customer_name, phone, address, subtotal, shipping, total, status, created_at FROM orders";
    const binds = [];
    if (status && STATUSES.includes(status)) {
      query += " WHERE status = ?";
      binds.push(status);
    }
    query += " ORDER BY id DESC LIMIT ? OFFSET ?";
    binds.push(limit, offset);

    const { results } = await env.DB.prepare(query).bind(...binds).all();
    return json({ ok: true, orders: results || [] });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
