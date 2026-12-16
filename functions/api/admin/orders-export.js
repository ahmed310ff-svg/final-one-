import { json } from "../../../lib/auth.js";

const STATUSES = ["pending", "confirmed", "processing", "shipped", "out_for_delivery", "delivered", "returned", "cancelled"];

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status") || "";
    const q = String(url.searchParams.get("q") || "").trim().slice(0, 80);
    const where = [];
    const binds = [];

    if (status && STATUSES.includes(status)) {
      where.push("status = ?");
      binds.push(status);
    }
    if (q) {
      const like = `%${q.replace(/[\\%_]/g, c => "\\" + c)}%`;
      where.push("(CAST(id AS TEXT) LIKE ? ESCAPE '\\' OR customer_name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\')");
      binds.push(like, like, like);
    }

    const clause = where.length ? " WHERE " + where.join(" AND ") : "";
    const { results: orders } = await env.DB.prepare(
      "SELECT id,user_id,customer_name,phone,address,governorate,subtotal,shipping,total,coupon_id,coupon_code,discount_amount,status,notes,shipping_company,tracking_number,estimated_delivery,admin_note,stock_restored_at,tracking_code,created_at FROM orders" +
      clause + " ORDER BY id DESC"
    ).bind(...binds).all();

    const orderIds = (orders || []).map(order => Number(order.id)).filter(Number.isFinite);
    const items = [];
    let history = [];
    // Query related records in safe-sized batches to avoid SQLite bind-variable limits.
    for (let offset = 0; offset < orderIds.length; offset += 80) {
      const ids = orderIds.slice(offset, offset + 80);
      const placeholders = ids.map(() => "?").join(",");
      const itemResult = await env.DB.prepare(
        "SELECT id,order_id,product_id,name,price,qty,size,color FROM order_items WHERE order_id IN (" + placeholders + ") ORDER BY order_id DESC,id ASC"
      ).bind(...ids).all();
      items.push(...(itemResult.results || []));
      try {
        const historyResult = await env.DB.prepare(
          "SELECT id,order_id,old_status,new_status,note,created_at FROM order_status_history WHERE order_id IN (" + placeholders + ") ORDER BY order_id DESC,created_at ASC"
        ).bind(...ids).all();
        history.push(...(historyResult.results || []));
      } catch (_) {
        // Older installations may not have the optional status-history table.
      }
    }

    return json({
      ok: true,
      orders: orders || [],
      items: items || [],
      history,
      exported_at: Date.now()
    });
  } catch (error) {
    console.error("Orders CSV export failed", error);
    return json({ ok: false, error: "EXPORT_FAILED" }, 500);
  }
}
