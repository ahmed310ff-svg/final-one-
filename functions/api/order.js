import {
  json,
  readBody,
  getUser,
  countAttempts,
  addAttempt,
  purgeOldAttempts,
  GOVERNORATES,
  FREE_SHIPPING_OVER,
} from "../../lib/auth.js";
import {
  normalizeVariants,
  totalStockFromVariants,
  getVariantStock,
  deductVariantStock,
} from "../../lib/variants.js";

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
  try {
    if (!env || !env.DB) {
      console.error("Missing env.DB binding");
      return json({ ok: false, error: "SERVER_ERROR" }, 500);
    }

    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "").slice(0, 15) : "";
    const address = typeof body.address === "string" ? body.address.trim().slice(0, 300) : "";
    const governorate = typeof body.governorate === "string" ? body.governorate.trim().slice(0, 50) : "";
    const lines = Array.isArray(body.lines) ? body.lines.slice(0, MAX_LINES) : [];
    const couponCode = typeof body.coupon_code === "string" ? body.coupon_code.trim().toUpperCase().replace(/\s+/g, "") : "";

    if (name.length < 2) return json({ ok: false, error: "BAD_NAME" }, 400);
    if (!/^01[0125]\d{8}$/.test(phone)) return json({ ok: false, error: "BAD_PHONE" }, 400);
    if (address.length < 5) return json({ ok: false, error: "BAD_ADDRESS" }, 400);
    if (!governorate || !(governorate in GOVERNORATES)) return json({ ok: false, error: "BAD_GOVERNORATE" }, 400);
    if (!lines.length) return json({ ok: false, error: "EMPTY_CART" }, 400);

    await purgeOldAttempts(env);
    const rateKey = "order:" + user.id;
    if (await countAttempts(env, rateKey) >= 10) return json({ ok: false, error: "RATE_LIMIT" }, 429);

    const recent = await env.DB.prepare(
      "SELECT id FROM orders WHERE user_id = ? AND created_at > ?"
    ).bind(user.id, Date.now() - 60000).first();
    if (recent) return json({ ok: false, error: "DUPLICATE_ORDER" }, 429);

    // تجميع حسب product|size|color
    const mergedLines = new Map();
    for (const l of lines) {
      const pid = parseInt(l && l.id, 10);
      const qty = Math.min(MAX_QTY, Math.max(1, parseInt(l && l.qty, 10) || 0));
      const size = typeof (l && l.size) === "string" ? l.size.trim().slice(0, 20) : "";
      const color = typeof (l && l.color) === "string" ? l.color.trim().slice(0, 30) : "";
      if (!pid || qty < 1) continue;

      const key = `${pid}|${size}|${color}`;
      const prev = mergedLines.get(key);
      if (prev) {
        prev.qty = Math.min(MAX_QTY, prev.qty + qty);
      } else {
        mergedLines.set(key, { pid, qty, size, color });
      }
    }

    const items = [];
    let subtotal = 0;
    // سنحفظ تحديثات الـ variants لكل منتج
    const productUpdates = new Map(); // pid -> { variants, totalStock, name_ar, price }

    for (const entry of mergedLines.values()) {
      const { pid, qty, size, color } = entry;

      let p = productUpdates.get(pid);
      if (!p) {
        const row = await env.DB.prepare(
          "SELECT id, name_ar, price, stock, sizes, colors, variants, images FROM products WHERE id = ? AND active = 1"
        ).bind(pid).first();
        if (!row) return json({ ok: false, error: "PRODUCT_UNAVAILABLE" }, 409);

        let sizes = [], colors = [], images = [];
        try { sizes = JSON.parse(row.sizes || "[]"); } catch (e) {}
        try { colors = JSON.parse(row.colors || "[]"); } catch (e) {}
        try { images = JSON.parse(row.images || "[]"); } catch (e) {}

        const variants = normalizeVariants(row.variants, colors, sizes, row.stock, images);
        p = {
          id: row.id,
          name_ar: row.name_ar,
          price: Number(row.price) || 0,
          variants,
          totalStock: totalStockFromVariants(variants)
        };
        productUpdates.set(pid, p);
      }

      // التحقق من المخزون الدقيق للون + المقاس
      const available = getVariantStock(p.variants, color, size);
      if (available < qty) {
        return json({
          ok: false,
          error: "OUT_OF_STOCK",
          product: p.name_ar,
          detail: color || size ? `اللون/المقاس غير متوفر بالكمية المطلوبة` : undefined
        }, 409);
      }

      // خصم من النسخة في الذاكرة
      const deducted = deductVariantStock(p.variants, color, size, qty);
      if (!deducted) {
        return json({ ok: false, error: "OUT_OF_STOCK", product: p.name_ar }, 409);
      }
      p.variants = deducted.variants;
      p.totalStock = deducted.totalStock;

      items.push({
        id: p.id,
        name: p.name_ar,
        price: p.price,
        qty,
        size: size || null,
        color: color || null,
      });
      subtotal += p.price * qty;
    }

    if (!items.length) return json({ ok: false, error: "EMPTY_CART" }, 400);

    let shipping = Number(GOVERNORATES[governorate]) || 0;
    if (subtotal >= FREE_SHIPPING_OVER) shipping = 0;
    let coupon = null, discount = 0;
    if (couponCode) {
      if (!/^[A-Z0-9_-]{3,32}$/.test(couponCode)) return json({ok:false,error:"COUPON_INVALID"},400);
      coupon = await env.DB.prepare("SELECT c.*, (SELECT COUNT(*) FROM coupon_redemptions r WHERE r.coupon_id=c.id) AS uses_count FROM coupons c WHERE c.code=? AND c.active=1").bind(couponCode).first();
      if (!coupon) return json({ok:false,error:"COUPON_INVALID"},400);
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

    // تطبيق خصم المخزون في قاعدة البيانات (variants + stock الإجمالي)
    const stmts = [];
    for (const [pid, p] of productUpdates.entries()) {
      stmts.push(
        env.DB.prepare(
          "UPDATE products SET variants = ?, stock = ? WHERE id = ? AND active = 1"
        ).bind(JSON.stringify(p.variants), p.totalStock, pid)
      );
    }
    const batchRes = await env.DB.batch(stmts);
    for (const r of batchRes) {
      if (!r || !r.meta || r.meta.changes === 0) {
        if (reservedCouponId) { try { await env.DB.prepare("UPDATE coupons SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE id=?").bind(Date.now(),reservedCouponId).run(); reservedCouponId=null; } catch (_) {} }
        if (reservedUserCouponId) { try { await env.DB.prepare("UPDATE coupon_user_usage SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE coupon_id=? AND user_id=?").bind(Date.now(),reservedUserCouponId,user.id).run(); reservedUserCouponId=null; } catch (_) {} }
        return json({ ok: false, error: "OUT_OF_STOCK" }, 409);
      }
    }

    // إنشاء الطلب
    const ins = await env.DB.prepare(
      "INSERT INTO orders (user_id, customer_name, phone, address, governorate, subtotal, shipping, total, coupon_id, coupon_code, discount_amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)"
    ).bind(user.id, name, phone, address, governorate, subtotal, shipping, total, coupon ? coupon.id : null, couponCode || null, discount, now).run();

    const orderId = ins && ins.meta ? ins.meta.last_row_id : null;
    if (!orderId) {
      throw new Error("Failed to obtain inserted order id");
    }

    if (coupon) {
      await env.DB.prepare("INSERT INTO coupon_redemptions (coupon_id,user_id,order_id,discount_amount,created_at) VALUES (?,?,?,?,?)").bind(coupon.id,user.id,orderId,discount,now).run();
      reservedCouponId = null;
      reservedUserCouponId = null;
    }

    const itemStmts = items.map((it) =>
      env.DB.prepare(
        "INSERT INTO order_items (order_id, product_id, name, price, qty, size, color) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(orderId, it.id, it.name, it.price, it.qty, it.size, it.color)
    );
    await env.DB.batch(itemStmts);
    await addAttempt(env, rateKey);

    try {
      await sendNewOrderEmail(env, {
        orderId, name, phone, address, governorate, subtotal, shipping, total, couponCode, discount, items,
      });
    } catch (emailErr) {
      console.error("Order email notification failed:", emailErr);
    }

    return json({ ok: true, id: orderId, total, shipping, discount, coupon_code: couponCode || null }, 200);
  } catch (e) {
    if (reservedCouponId) { try { await env.DB.prepare("UPDATE coupons SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE id=?").bind(Date.now(),reservedCouponId).run(); } catch (_) {} }
    if (reservedUserCouponId) { try { await env.DB.prepare("UPDATE coupon_user_usage SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE coupon_id=? AND user_id=?").bind(Date.now(),reservedUserCouponId,user.id).run(); } catch (_) {} }
    console.error("Order POST error:", e && e.message ? e.message : e);
    return json({ ok: false, error: (e && e.message) ? e.message : String(e) }, 500);
  }
}
