import { json, readBody, normalizeDigits, countAttempts, addAttempt, purgeOldAttempts } from "../../lib/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const orderId = parseInt(normalizeDigits(body.order_id || ""), 10);
    const phone = normalizeDigits(body.phone || "").replace(/\D/g, "").slice(0, 15);

    if (!orderId || !/^01[0125]\d{8}$/.test(phone)) {
      return json({ ok: false, error: "BAD_INPUT" }, 400);
    }

    // منع تخمين رقم الهاتف: محاولات فاشلة محدودة لكل IP ولكل طلب
    const ipKey = "trk:" + (request.headers.get("CF-Connecting-IP") || "unknown");
    const ordKey = "trko:" + orderId;
    await purgeOldAttempts(env);
    if (await countAttempts(env, ipKey) >= 15 || await countAttempts(env, ordKey) >= 10) {
      return json({ ok: false, error: "RATE_LIMIT" }, 429);
    }

    const order = await env.DB.prepare(
      `SELECT id, customer_name, phone, address, governorate, subtotal, shipping, total, status, shipping_company, tracking_number, estimated_delivery, created_at
       FROM orders WHERE id = ? AND phone = ?`
    ).bind(orderId, phone).first();

    if (!order) {
      await addAttempt(env, ipKey);
      await addAttempt(env, ordKey);
      return json({ ok: false, error: "NOT_FOUND" }, 404);
    }

    const { results: items } = await env.DB.prepare(
      "SELECT name, price, qty, size, color FROM order_items WHERE order_id = ?"
    ).bind(orderId).all();
    let history = [];
    try {
      const h = await env.DB.prepare(
        "SELECT old_status,new_status,note,created_at FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC"
      ).bind(orderId).all();
      history = h.results || [];
    } catch (_) {}

    // hide full name partially
    const name = order.customer_name || "";
    const maskedName = name.length > 2 ? name.slice(0, 2) + "*".repeat(Math.min(4, name.length - 2)) : name;

    return json({
      ok: true,
      order: {
        id: order.id,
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
