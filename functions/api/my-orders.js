import { json, getUser } from "../../lib/auth.js";

export async function onRequestGet({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const { results: rows } = await env.DB.prepare(
      `WITH recent_orders AS (SELECT id FROM orders WHERE user_id=? ORDER BY created_at DESC, id DESC LIMIT 50)
       SELECT o.id, o.customer_name, o.phone, o.address, o.governorate, o.subtotal, o.shipping, o.total,
              o.status, o.created_at, o.tracking_code,
              oi.name AS item_name, oi.price AS item_price, oi.qty AS item_qty,
              oi.size AS item_size, oi.color AS item_color
       FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
       JOIN recent_orders recent ON recent.id=o.id
       ORDER BY o.created_at DESC, o.id DESC, oi.id ASC`
    ).bind(user.id).all();
    const grouped = new Map();
    for (const row of rows || []) {
      let order = grouped.get(row.id);
      if (!order) {
        order = { id: row.id, customer_name: row.customer_name, phone: row.phone, address: row.address,
          governorate: row.governorate, subtotal: row.subtotal, shipping: row.shipping, total: row.total,
          status: row.status, created_at: row.created_at, tracking_code: row.tracking_code || null, items: [] };
        grouped.set(row.id, order);
      }
      if (row.item_name != null) order.items.push({ name: row.item_name, price: row.item_price, qty: row.item_qty, size: row.item_size, color: row.item_color });
    }
    return json({ ok: true, orders: [...grouped.values()] });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
