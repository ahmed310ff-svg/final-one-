import { json } from "../../../lib/auth.js";

export async function onRequestGet({ env }) {
  try {
    const totals = await env.DB.prepare(
      "SELECT COUNT(*) AS orders_count, COALESCE(SUM(total),0) AS revenue FROM orders WHERE status != 'cancelled'"
    ).first();

    const { results: byStatus } = await env.DB.prepare(
      "SELECT status, COUNT(*) AS n FROM orders GROUP BY status"
    ).all();

    const { results: topProducts } = await env.DB.prepare(
      `SELECT oi.product_id, oi.name, SUM(oi.qty) AS qty, SUM(oi.qty * oi.price) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelled'
       GROUP BY oi.product_id, oi.name
       ORDER BY qty DESC LIMIT 5`
    ).all();

    const usersCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first();
    const productsCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM products WHERE active = 1").first();

    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const last30 = await env.DB.prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE created_at > ? AND status != 'cancelled'"
    ).bind(since).first();

    return json({
      ok: true,
      orders_count: totals.orders_count,
      revenue: totals.revenue,
      by_status: byStatus || [],
      top_products: topProducts || [],
      users_count: usersCount.n,
      products_count: productsCount.n,
      last30_orders: last30.n,
      last30_revenue: last30.revenue
    });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
