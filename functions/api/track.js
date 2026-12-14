import { json, readBody, normalizeDigits, countAttempts, addAttempt, purgeOldAttempts, sha256Hex } from "../../lib/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const orderRef = String(body.order_ref || body.order_id || "").trim().toUpperCase().slice(0,40);
    const legacyOrderId = /^\d+$/.test(orderRef) ? parseInt(orderRef,10) : 0;
    const phone = normalizeDigits(body.phone || "").replace(/\D/g, "").slice(0, 15);

    if (!orderRef || !/^01[0125]\d{8}$/.test(phone)) {
      return json({ ok: false, error: "BAD_INPUT" }, 400);
    }

    // منع تخمين رقم الهاتف: محاولات فاشلة محدودة لكل IP ولكل طلب
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const ipKey = "trk-ip:" + ip;
    const referenceKey = "trk-ref:" + ip + ":" + await sha256Hex(orderRef);
    await purgeOldAttempts(env);
    // محاولات محدودة للمرجع نفسه، وحد واسع للعنوان لمنع تخمين الأكواد دون حبس كل عملاء شبكة مشتركة.
    if (await countAttempts(env, referenceKey) >= 10 || await countAttempts(env, ipKey) >= 100) {
      return json({ ok: false, error: "RATE_LIMIT" }, 429);
    }

    const order = await env.DB.prepare(
      `SELECT id, tracking_code, customer_name, phone, address, governorate, subtotal, shipping, total, status, shipping_company, tracking_number, estimated_delivery, created_at
       FROM orders WHERE ((tracking_code = ? AND tracking_code IS NOT NULL) OR (? > 0 AND id = ? AND tracking_code IS NULL)) AND phone = ?`
    ).bind(orderRef, legacyOrderId, legacyOrderId, phone).first();

    if (!order) {
      await addAttempt(env, referenceKey);
      await addAttempt(env, ipKey);
      return json({ ok: false, error: "NOT_FOUND" }, 404);
    }

    const { results: items } = await env.DB.prepare(
      "SELECT name, price, qty, size, color FROM order_items WHERE order_id = ?"
    ).bind(order.id).all();
    let history = [];
    try {
      const h = await env.DB.prepare(
        "SELECT old_status,new_status,note,created_at FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC"
      ).bind(order.id).all();
      history = h.results || [];
    } catch (_) {}

    // hide full name partially
    const name = order.customer_name || "";
    const maskedName = name.length > 2 ? name.slice(0, 2) + "*".repeat(Math.min(4, name.length - 2)) : name;

    return json({
      ok: true,
      order: {
        id: order.id,
        tracking_code: order.tracking_code || null,
        customer_name: maskedName,
        governorate: order.governorate,
        address: order.address ? order.address.slice(0, 12) + "..." : "",
        subtotal: order.subtotal,
        shipping: order.shipping,
        total: order.total,
        status: order.status,
        shipping_company: order.shipping_company || "",
        tracking_number: order.tracking_number || "",
        estimated_delivery: order.estimated_delivery || "",
        created_at: order.created_at,
        items: items || [],
        history
      }
    });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
