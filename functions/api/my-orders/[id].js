import { json, getUser } from "../../../lib/auth.js";
import { releaseStatement } from "../../../lib/products.js";

async function notifyAdmin(env, order) {
  if (!env.RESEND_API_KEY || !env.ADMIN_EMAIL) return;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.FROM_EMAIL || "onboarding@resend.dev", to: [env.ADMIN_EMAIL], subject: `إلغاء طلب من العميل #${order.id}`, text: `قام العميل بإلغاء الطلب #${order.id} قبل الشحن.\nالعميل: ${order.customer_name}\nالهاتف: ${order.phone}\nالإجمالي: ${order.total} ج.م` })
  });
  if (!response.ok) console.error("Customer cancellation email failed", response.status, await response.text());
}

export async function onRequestPost({ request, env, params }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);
    const id = Number(params.id);
    if (!Number.isSafeInteger(id) || id < 1) return json({ ok: false, error: "BAD_ID" }, 400);
    const order = await env.DB.prepare("SELECT id,user_id,status,customer_name,phone,total,coupon_id FROM orders WHERE id=? AND user_id=?").bind(id, user.id).first();
    if (!order) return json({ ok: false, error: "NOT_FOUND" }, 404);
    if (!["pending", "confirmed", "processing"].includes(order.status)) return json({ ok: false, error: "CANNOT_CANCEL_AFTER_SHIPPING" }, 409);
    const { results: lines } = await env.DB.prepare("SELECT product_id,qty,size,color FROM order_items WHERE order_id=?").bind(id).all();
    const restock = [];
    for (const line of lines || []) {
      if (!line.product_id) continue;
      let product = await env.DB.prepare("SELECT id,group_key,color_name,size_stock FROM products WHERE id=?").bind(line.product_id).first();
      if (!product) continue;
      if (line.color && (product.color_name || "") !== line.color) {
        const sibling = await env.DB.prepare("SELECT id,group_key,color_name,size_stock FROM products WHERE group_key=? AND color_name=?").bind(product.group_key, line.color).first();
        if (sibling) product = sibling;
      }
      restock.push(releaseStatement(env.DB, product, line.size || "", Math.max(1, Number(line.qty) || 1), id, "cancelled"));
    }
    const now = Date.now();
    const guard = "EXISTS (SELECT 1 FROM orders WHERE id=? AND user_id=? AND status='cancelled' AND stock_restored_at=0)";
    const statements = [env.DB.prepare("UPDATE orders SET status='cancelled',stock_restored_at=0 WHERE id=? AND user_id=? AND status=?").bind(id, user.id, order.status), ...restock];
    if (order.coupon_id) statements.push(
      env.DB.prepare(`DELETE FROM coupon_redemptions WHERE order_id=? AND ${guard}`).bind(id, id, user.id),
      env.DB.prepare(`UPDATE coupons SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END,updated_at=? WHERE id=? AND ${guard}`).bind(now, order.coupon_id, id, user.id),
      env.DB.prepare(`UPDATE coupon_user_usage SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END,updated_at=? WHERE coupon_id=? AND user_id=? AND ${guard}`).bind(now, order.coupon_id, user.id, id, user.id)
    );
    statements.push(
      env.DB.prepare(`INSERT INTO order_status_history(order_id,old_status,new_status,note,created_at) SELECT ?,?,'cancelled','ألغى العميل الطلب',? WHERE ${guard}`).bind(id, order.status, now, id, user.id),
      env.DB.prepare(`INSERT INTO admin_activity(admin_id,action,entity_type,entity_id,details,created_at) SELECT ?,'customer_order_cancelled','order',?,?,? WHERE ${guard}`).bind(`customer:${user.id}`, String(id), JSON.stringify({ user_id: user.id }), now, id, user.id),
      env.DB.prepare("UPDATE orders SET stock_restored_at=1 WHERE id=? AND user_id=? AND status='cancelled' AND stock_restored_at=0").bind(id, user.id)
    );
    const results = await env.DB.batch(statements);
    if (!results?.[0]?.meta || results[0].meta.changes !== 1) return json({ ok: false, error: "ORDER_CONFLICT" }, 409);
    try { await notifyAdmin(env, order); } catch (e) { console.error("Customer cancellation notification failed", e); }
    return json({ ok: true });
  } catch (e) { console.error("Customer order cancellation failed", e); return json({ ok: false, error: "SERVER_ERROR" }, 500); }
}
