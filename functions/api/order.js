import {
  json,
  readBody,
  getUser,
  countAttempts,
  addAttempt,
  purgeOldAttempts,
  GOVERNORATES,
  FREE_SHIPPING_OVER,
  hasGov,
} from "../../lib/auth.js";
import { availableFor, reserveStatement, releaseStatement } from "../../lib/products.js";

const MAX_QTY = 20, MAX_LINES = 20;

async function sendNewOrderEmail(env, payload) {
  if (!env.RESEND_API_KEY || !env.ADMIN_EMAIL) return;

  const from = env.FROM_EMAIL || "onboarding@resend.dev";
  const itemsLines = payload.items
    .map((it) => {
      let line = `- ${it.name} × ${it.qty} (${it.price} ج.م)`;
      if (it.size) line += ` | مقاس: ${it.size}`;
      if (it.color) line += ` | لون: ${it.color}`;
      return line;
    })
    .join("\n");

  const text = [
    `تم تأكيد طلب جديد رقم #${payload.orderId}`,
    `العميل: ${payload.name}`,
    `الهاتف: ${payload.phone}`,
    `المحافظة: ${payload.governorate || "-"}`,
    `العنوان: ${payload.address}`,
    `ملاحظات العميل: ${payload.notes || "—"}`,
    `المجموع الفرعي: ${payload.subtotal} ج.م`,
    `الشحن: ${payload.shipping} ج.م`,
    `كوبون الخصم: ${payload.couponCode || "—"} (${payload.discount || 0} ج.م)`,
    `الإجمالي النهائي: ${payload.total} ج.م`,
    "",
    "المنتجات:",
    itemsLines,
  ].join("\n");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [env.ADMIN_EMAIL],
      subject: `طلب جديد #${payload.orderId} - ${payload.name} (${payload.total} ج.م)`,
      text,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    console.error("Resend email error:", res.status, errBody);
  }
}

export async function onRequestPost({ request, env }) {
  let reservedCouponId = null, reservedUserCouponId = null;
  let user = null, reserved = [], orderId = null;

  // تراجع آمن: يرجّع المخزون والكوبون ويحذف الطلب لو فشل أي شيء قبل اكتماله
  async function releaseReserved() {
    if (!reserved.length) return;
    try {
      await env.DB.batch(reserved.map(r => releaseStatement(env.DB, r.row, r.size, r.qty)));
    } catch (err) { console.error("Stock rollback failed:", err); }
    reserved = [];
  }
  async function releaseCoupons() {
    if (reservedCouponId) { try { await env.DB.prepare("UPDATE coupons SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE id=?").bind(Date.now(),reservedCouponId).run(); } catch (_) {} reservedCouponId = null; }
    if (reservedUserCouponId && user) { try { await env.DB.prepare("UPDATE coupon_user_usage SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE coupon_id=? AND user_id=?").bind(Date.now(),reservedUserCouponId,user.id).run(); } catch (_) {} reservedUserCouponId = null; }
  }
  async function deleteOrder() {
    if (!orderId) return;
    try {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM coupon_redemptions WHERE order_id=?").bind(orderId),
        env.DB.prepare("DELETE FROM order_items WHERE order_id=?").bind(orderId),
        env.DB.prepare("DELETE FROM order_status_history WHERE order_id=?").bind(orderId),
        env.DB.prepare("DELETE FROM orders WHERE id=?").bind(orderId),
      ]);
    } catch (err) { console.error("Order rollback failed:", err); }
    orderId = null;
  }

  try {
    if (!env || !env.DB) {
      console.error("Missing env.DB binding");
      return json({ ok: false, error: "SERVER_ERROR" }, 500);
    }

    user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "").slice(0, 15) : "";
    const address = typeof body.address === "string" ? body.address.trim().slice(0, 300) : "";
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "";
    const governorate = typeof body.governorate === "string" ? body.governorate.trim().slice(0, 50) : "";
    const lines = Array.isArray(body.lines) ? body.lines.slice(0, MAX_LINES) : [];
    const couponCode = typeof body.coupon_code === "string" ? body.coupon_code.trim().toUpperCase().replace(/\s+/g, "") : "";

    if (name.length < 2) return json({ ok: false, error: "BAD_NAME" }, 400);
    if (!/^01[0125]\d{8}$/.test(phone)) return json({ ok: false, error: "BAD_PHONE" }, 400);
    if (address.length < 5) return json({ ok: false, error: "BAD_ADDRESS" }, 400);
    if (!governorate || !hasGov(governorate)) return json({ ok: false, error: "BAD_GOVERNORATE" }, 400);
    if (!lines.length) return json({ ok: false, error: "EMPTY_CART" }, 400);

    await purgeOldAttempts(env);
    const rateKey = "order:" + user.id;
    if (await countAttempts(env, rateKey) >= 10) return json({ ok: false, error: "RATE_LIMIT" }, 429);

    const recent = await env.DB.prepare(
      "SELECT id FROM orders WHERE user_id = ? AND created_at > ?"
    ).bind(user.id, Date.now() - 60000).first();
    if (recent) return json({ ok: false, error: "DUPLICATE_ORDER" }, 429);

    // تجميع حسب المنتج|المقاس (كل لون هو منتج مستقل، فاللون يأتي من صف المنتج نفسه)
    const mergedLines = new Map();
    for (const l of lines) {
      const pid = parseInt(l && l.id, 10);
      const qty = Math.min(MAX_QTY, Math.max(1, parseInt(l && l.qty, 10) || 0));
      const size = typeof (l && l.size) === "string" ? l.size.trim().slice(0, 20) : "";
      if (!pid || qty < 1) continue;
      const key = `${pid}|${size}`;
      const prev = mergedLines.get(key);
      if (prev) prev.qty = Math.min(MAX_QTY, prev.qty + qty);
      else mergedLines.set(key, { pid, qty, size });
    }

    const items = [];
    const rowCache = new Map();
    let subtotal = 0;

    for (const { pid, qty, size } of mergedLines.values()) {
      let row = rowCache.get(pid);
      if (!row) {
        row = await env.DB.prepare(
          "SELECT id, name_ar, color_name, price, discount, stock, size_stock FROM products WHERE id = ? AND active = 1"
        ).bind(pid).first();
        if (!row) return json({ ok: false, error: "PRODUCT_UNAVAILABLE" }, 409);
        rowCache.set(pid, row);
      }

      const available = availableFor(row, size);
      if (available === null) {
        return json({ ok: false, error: "BAD_SIZE", product: row.name_ar }, 400);
      }
      if (available < qty) {
        return json({
          ok: false, error: "OUT_OF_STOCK", product: row.name_ar,
          detail: [row.color_name, size].filter(Boolean).join(" / ") || undefined
        }, 409);
      }

      const unitPrice = Math.round((Number(row.price) || 0) * (100 - Math.max(0, Math.min(90, Number(row.discount) || 0))) / 100);
      items.push({
        id: row.id,
        name: row.name_ar,
        price: unitPrice,
        qty,
        size: size || null,
        color: row.color_name || null,
        row
      });
      subtotal += unitPrice * qty;
    }

    if (!items.length) return json({ ok: false, error: "EMPTY_CART" }, 400);

    let rates = GOVERNORATES, freeOver = FREE_SHIPPING_OVER;
    try {
      const {results:settings}=await env.DB.prepare("SELECT setting_key,setting_value FROM store_settings WHERE setting_key IN ('free_shipping_over','shipping_rates')").all();
      const cfg=Object.fromEntries((settings||[]).map(x=>[x.setting_key,x.setting_value]));
      if(cfg.free_shipping_over&&Number(cfg.free_shipping_over)>0)freeOver=Number(cfg.free_shipping_over);
      if(cfg.shipping_rates){const parsed=JSON.parse(cfg.shipping_rates);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))rates={...GOVERNORATES,...parsed};}
    } catch (_) {}
    let shipping = Object.prototype.hasOwnProperty.call(rates, governorate) ? (Number(rates[governorate]) || 0) : (GOVERNORATES[governorate] || 0);
    if (subtotal >= freeOver) shipping = 0;
    let coupon = null, discount = 0;
    if (couponCode) {
      if (!/^[A-Z0-9_-]{3,32}$/.test(couponCode)) return json({ok:false,error:"COUPON_INVALID"},400);
      if (await countAttempts(env, "cpn:" + user.id) >= 10) return json({ok:false,error:"RATE_LIMIT"},429);
      coupon = await env.DB.prepare("SELECT c.*, (SELECT COUNT(*) FROM coupon_redemptions r WHERE r.coupon_id=c.id) AS uses_count FROM coupons c WHERE c.code=? AND c.active=1").bind(couponCode).first();
      if (!coupon) { await addAttempt(env, "cpn:" + user.id); return json({ok:false,error:"COUPON_INVALID"},400); }
      const nowCheck = Date.now();
      if ((coupon.starts_at && nowCheck < coupon.starts_at) || (coupon.ends_at && nowCheck > coupon.ends_at)) return json({ok:false,error:"COUPON_EXPIRED"},400);
      if (subtotal < coupon.min_order) return json({ok:false,error:"COUPON_MIN_ORDER",min_order:coupon.min_order},400);
      if (coupon.usage_limit != null && coupon.uses_count >= coupon.usage_limit) return json({ok:false,error:"COUPON_LIMIT"},400);
      const userUses = await env.DB.prepare("SELECT uses_count AS n FROM coupon_user_usage WHERE coupon_id=? AND user_id=?").bind(coupon.id,user.id).first();
      if (userUses && userUses.n >= coupon.per_user_limit) return json({ok:false,error:"COUPON_USER_LIMIT"},400);
      discount = coupon.discount_type === "percent" ? Math.floor(subtotal * coupon.discount_value / 100) : coupon.discount_value;
      if (coupon.max_discount != null) discount = Math.min(discount,coupon.max_discount);
      discount = Math.max(0,Math.min(subtotal,discount));
      const reserve = await env.DB.prepare("UPDATE coupons SET uses_count=uses_count+1, updated_at=? WHERE id=? AND active=1 AND (usage_limit IS NULL OR uses_count < usage_limit)").bind(Date.now(),coupon.id).run();
      if (!reserve.meta || reserve.meta.changes !== 1) return json({ok:false,error:"COUPON_LIMIT"},409);
      reservedCouponId = coupon.id;
      const userReserve = await env.DB.prepare("INSERT INTO coupon_user_usage (coupon_id,user_id,uses_count,updated_at) VALUES (?,?,1,?) ON CONFLICT(coupon_id,user_id) DO UPDATE SET uses_count=uses_count+1, updated_at=excluded.updated_at WHERE uses_count < ? RETURNING uses_count").bind(coupon.id,user.id,Date.now(),coupon.per_user_limit).first();
      if (!userReserve) {
        await env.DB.prepare("UPDATE coupons SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE id=?").bind(Date.now(),coupon.id).run();
        reservedCouponId = null;
        return json({ok:false,error:"COUPON_USER_LIMIT"},409);
      }
      reservedUserCouponId = coupon.id;
    }
    const total = subtotal - discount + shipping;
    const now = Date.now();

    // خصم المخزون: عملية ذرّية داخل SQL لكل بند (لا تنجح إلا لو الكمية ما زالت متاحة)
    const stockRes = await env.DB.batch(items.map(it => reserveStatement(env.DB, it.row, it.size || "", it.qty)));
    let stockFailed = false;
    stockRes.forEach((r, i) => {
      if (r && r.meta && r.meta.changes === 1) reserved.push({ row: items[i].row, size: items[i].size || "", qty: items[i].qty });
      else stockFailed = true;
    });
    if (stockFailed) {
      await releaseReserved();
      await releaseCoupons();
      return json({ ok: false, error: "OUT_OF_STOCK" }, 409);
    }

    // إنشاء الطلب (وأي فشل بعد خصم المخزون يرجّع المخزون ويحذف الطلب الناقص)
    const ins = await env.DB.prepare(
      "INSERT INTO orders (user_id, customer_name, phone, address, governorate, subtotal, shipping, total, coupon_id, coupon_code, discount_amount, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)"
    ).bind(user.id, name, phone, address, governorate, subtotal, shipping, total, coupon ? coupon.id : null, couponCode || null, discount, notes, now).run();

    orderId = ins && ins.meta ? ins.meta.last_row_id : null;
    if (!orderId) throw new Error("Failed to obtain inserted order id");

    // سجل بداية رحلة الطلب حتى تظهر خطوة "تم استلام الطلب" في شاشة العميل.
    await env.DB.prepare(
      "INSERT INTO order_status_history(order_id,old_status,new_status,note,created_at) VALUES(?,NULL,'pending','تم استلام الطلب',?)"
    ).bind(orderId, now).run();

    if (coupon) {
      await env.DB.prepare("INSERT INTO coupon_redemptions (coupon_id,user_id,order_id,discount_amount,created_at) VALUES (?,?,?,?,?)").bind(coupon.id,user.id,orderId,discount,now).run();
    }

    await env.DB.batch(items.map((it) =>
      env.DB.prepare(
        "INSERT INTO order_items (order_id, product_id, name, price, qty, size, color) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(orderId, it.id, it.name, it.price, it.qty, it.size, it.color)
    ));

    // اكتمل الطلب: لا رجوع للكوبون/المخزون بعد الآن
    reservedCouponId = null;
    reservedUserCouponId = null;
    reserved = [];
    await addAttempt(env, rateKey);

    try {
      await sendNewOrderEmail(env, {
        orderId, name, phone, address, governorate, notes, subtotal, shipping, total, couponCode, discount, items,
      });
    } catch (emailErr) {
      console.error("Order email notification failed:", emailErr);
    }

    if (user?.id) { try { await env.DB.prepare("UPDATE abandoned_carts SET recovered_at=?,updated_at=? WHERE user_id=?").bind(Date.now(),Date.now(),user.id).run(); } catch (_) {} }
    return json({ ok: true, id: orderId, total, shipping, discount, coupon_code: couponCode || null }, 200);
  } catch (e) {
    console.error("Order POST error:", e && e.message ? e.message : e);
    await deleteOrder();
    await releaseReserved();
    await releaseCoupons();
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
