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
      `SELECT oi.product_id, oi.name, oi.color, SUM(oi.qty) AS qty, SUM(oi.qty * oi.price) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelled'
       GROUP BY oi.product_id, oi.name, oi.color
       ORDER BY qty DESC LIMIT 8`
    ).all();

    const usersCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first();
    const delivered = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE status='delivered'").first();
    const pending = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('pending','confirmed','processing')").first();
    const cancelled = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status='cancelled'").first();
    const avgOrder = await env.DB.prepare("SELECT COALESCE(AVG(total),0) AS n FROM orders WHERE status='delivered'").first();
    const delivered = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE status='delivered'").first();
    const pending = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('pending','confirmed','processing')").first();
    const cancelled = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status='cancelled'").first();
    const avgOrder = await env.DB.prepare("SELECT COALESCE(AVG(total),0) AS n FROM orders WHERE status='delivered'").first();
    const delivered = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE status='delivered'").first();
    const pending = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('pending','confirmed','processing')").first();
    const cancelled = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status='cancelled'").first();
    const avgOrder = await env.DB.prepare("SELECT COALESCE(AVG(total),0) AS n FROM orders WHERE status='delivered'").first();
    const productsCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM products WHERE active = 1").first();

    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const last30 = await env.DB.prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS revenue FROM orders WHERE created_at > ? AND status != 'cancelled'"
    ).bind(since).first();

    // daily revenue last 14 days
    const since14 = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const { results: daily } = await env.DB.prepare(
      `SELECT date(created_at/1000, 'unixepoch') AS day,
              COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue
       FROM orders
       WHERE created_at > ? AND status != 'cancelled'
       GROUP BY day ORDER BY day ASC`
    ).bind(since14).all();

    const lowStock = await env.DB.prepare(
      "SELECT id, name_ar, color_name, stock FROM products WHERE active = 1 AND stock <= 5 ORDER BY stock ASC, id ASC LIMIT 15"
    ).all();

    return json({
      ok: true,
      orders_count: totals.orders_count,
      revenue: totals.revenue,
      delivered_orders: delivered.n, delivered_revenue: delivered.revenue, pending_orders: pending.n, cancelled_orders: cancelled.n, average_order: avgOrder.n,
      delivered_orders: delivered.n, delivered_revenue: delivered.revenue, pending_orders: pending.n, cancelled_orders: cancelled.n, average_order: avgOrder.n,
      delivered_orders: delivered.n, delivered_revenue: delivered.revenue, pending_orders: pending.n, cancelled_orders: cancelled.n, average_order: avgOrder.n,
      by_status: byStatus || [],
      top_products: topProducts || [],
      users_count: usersCount.n,
      products_count: productsCount.n,
      last30_orders: last30.n,
      last30_revenue: last30.revenue,
      daily: daily || [],
      low_stock: lowStock.results || []
    });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
