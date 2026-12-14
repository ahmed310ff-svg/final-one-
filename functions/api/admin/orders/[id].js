import { json, readBody } from "../../../../lib/auth.js";
import { logAdmin } from "../../../../lib/admin-audit.js";
import { releaseStatement } from "../../../../lib/products.js";

const STATUSES = ["pending", "confirmed", "processing", "shipped", "out_for_delivery", "delivered", "returned", "cancelled"];
const ALLOWED = {
  pending: ["confirmed", "processing", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["out_for_delivery", "delivered", "returned"],
  out_for_delivery: ["delivered", "returned"],
  delivered: ["returned"], returned: [], cancelled: []
};

const STATUS_AR={pending:"تم استلام الطلب",confirmed:"تم تأكيد الطلب",processing:"قيد التجهيز",shipped:"تم الشحن",out_for_delivery:"خرج للتوصيل",delivered:"تم التسليم",returned:"مرتجع",cancelled:"ملغي"};
async function notifyCustomerStatus(env,order,nextStatus){
  if(!order.email||!env.RESEND_API_KEY)return;
  const text=`مرحباً ${order.customer_name}،\nتم تحديث حالة طلبك #${order.id} إلى: ${STATUS_AR[nextStatus]||nextStatus}.\nرقم مرجع التتبع: ${order.tracking_code||order.id}.`;
  const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:env.FROM_EMAIL||"onboarding@resend.dev",to:[order.email],subject:`تحديث حالة طلبك #${order.id}`,text})});
  if(!res.ok)console.error("Customer status email failed",res.status,await res.text());
}

export async function onRequestGet({ params, env }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const order = await env.DB.prepare("SELECT id,user_id,customer_name,phone,email,address,governorate,subtotal,shipping,total,status,shipping_company,tracking_number,estimated_delivery,admin_note,tracking_code,created_at FROM orders WHERE id=?").bind(id).first();
    if (!order) return json({ ok: false, error: "NOT_FOUND" }, 404);
    const { results: items } = await env.DB.prepare("SELECT product_id,name,price,qty,size,color FROM order_items WHERE order_id=?").bind(id).all();
    let history = [];
    try { const h = await env.DB.prepare("SELECT old_status,new_status,note,created_at FROM order_status_history WHERE order_id=? ORDER BY created_at DESC").bind(id).all(); history = h.results || []; } catch (_) {}
    return json({ ok: true, order, items: items || [], history });
  } catch (_) { return json({ ok: false, error: "SERVER_ERROR" }, 500); }
}

export async function onRequestPost({ params, request, env, data }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    if (typeof body.status === "undefined") {
      const company=String(body.shipping_company||"").trim().slice(0,100), tracking=String(body.tracking_number||"").trim().slice(0,100), eta=body.estimated_delivery?String(body.estimated_delivery).slice(0,30):null, note=String(body.admin_note||"").trim().slice(0,1000);
      const changed = await env.DB.prepare("UPDATE orders SET shipping_company=?,tracking_number=?,estimated_delivery=?,admin_note=? WHERE id=?").bind(company,tracking,eta,note,id).run();
      if (!changed.meta?.changes) return json({ok:false,error:"NOT_FOUND"},404);
      await logAdmin(env,data,"order_shipping_details_update","order",id,{shipping_company:company,tracking_number:tracking,estimated_delivery:eta});
      return json({ok:true});
    }
    if (!STATUSES.includes(body.status)) return json({ ok: false, error: "BAD_STATUS" }, 400);
    const order = await env.DB.prepare("SELECT id,status FROM orders WHERE id=?").bind(id).first();
    if (!order) return json({ ok: false, error: "NOT_FOUND" }, 404);
    if (order.status === body.status) return json({ ok: true, unchanged: true });
    if (!(ALLOWED[order.status] || []).includes(body.status)) return json({ ok: false, error: "INVALID_TRANSITION", current: order.status }, 409);

    // إرجاع المخزون مرة واحدة فقط عند إلغاء طلب قابل للإلغاء.
    // كل لون منتج مستقل، فالإرجاع يتم على صف المنتج نفسه (أو على اللون المطابق بالاسم لو الطلب قديم).
    const restock = [];
    if (body.status === "cancelled" || body.status === "returned") {
      const { results: lines } = await env.DB.prepare("SELECT product_id,qty,size,color FROM order_items WHERE order_id=?").bind(id).all();
      for (const line of (lines || [])) {
        if (!line.product_id) continue;
        let product = await env.DB.prepare("SELECT id,group_key,color_name,size_stock FROM products WHERE id=?").bind(line.product_id).first();
        if (!product) continue;
        if (line.color && (product.color_name || "") !== line.color) {
          const sibling = await env.DB.prepare("SELECT id,group_key,color_name,size_stock FROM products WHERE group_key=? AND color_name=?").bind(product.group_key, line.color).first();
          if (sibling) product = sibling;
        }
        restock.push(releaseStatement(env.DB, product, line.size || "", Math.max(1, Number(line.qty) || 1), id, body.status));
      }
    }
    const now = Date.now();
    const note = String(body.note || "").slice(0,300);

    if (body.status === "cancelled" || body.status === "returned") {
      // حالة الطلب + رد المخزون + سجل الحالة ضمن batch واحدة ذرّية.
      // stock_restored_at=0 هو حارس مؤقت داخل المعاملة؛ القيمة الافتراضية 1 تحمي الطلبات التاريخية.
      const oc = await env.DB.prepare("SELECT coupon_id, user_id FROM orders WHERE id=?").bind(id).first();
      const guard = `EXISTS (SELECT 1 FROM orders WHERE id=? AND status='${body.status}' AND stock_restored_at=0)`;
      const statements = [
        env.DB.prepare("UPDATE orders SET status=?, stock_restored_at=0 WHERE id=? AND status=?").bind(body.status, id, order.status),
        ...restock
      ];
      if (body.status === "cancelled" && oc?.coupon_id) {
        statements.push(
          env.DB.prepare(`DELETE FROM coupon_redemptions WHERE order_id=? AND ${guard}`).bind(id, id),
          env.DB.prepare(`UPDATE coupons SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE id=? AND ${guard}`).bind(now, oc.coupon_id, id),
          env.DB.prepare(`UPDATE coupon_user_usage SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE coupon_id=? AND user_id=? AND ${guard}`).bind(now, oc.coupon_id, oc.user_id, id)
        );
      }
      statements.push(
        env.DB.prepare(`INSERT INTO order_status_history(order_id,old_status,new_status,note,created_at)
          SELECT ?,?,?,?,? WHERE ${guard}`).bind(id, order.status, body.status, note, now, id),
        env.DB.prepare("UPDATE orders SET stock_restored_at=1 WHERE id=? AND status=? AND stock_restored_at=0").bind(id, body.status)
      );
      const results = await env.DB.batch(statements);
      if (!results?.[0]?.meta || results[0].meta.changes !== 1) return json({ ok: false, error: "ORDER_CONFLICT" }, 409);
    } else {
      const upd = await env.DB.prepare("UPDATE orders SET status=? WHERE id=? AND status=?").bind(body.status, id, order.status).run();
      if (!upd?.meta || upd.meta.changes !== 1) return json({ ok: false, error: "ORDER_CONFLICT" }, 409);
      await env.DB.prepare("INSERT INTO order_status_history(order_id,old_status,new_status,note,created_at) VALUES(?,?,?,?,?)").bind(id, order.status, body.status, note, now).run();
    }

    await logAdmin(env,data,"order_status_change","order",id,{from:order.status,to:body.status,note:body.note||""});
    try { const customer=await env.DB.prepare("SELECT id,customer_name,email,tracking_code FROM orders WHERE id=?").bind(id).first(); if(customer) await notifyCustomerStatus(env,customer,body.status); } catch(e) { console.error("Customer status notification failed",e); }
    return json({ ok: true });
  } catch (e) { console.error("Order status update failed", e); return json({ ok: false, error: "STATUS_UPDATE_FAILED" }, 500); }
}
