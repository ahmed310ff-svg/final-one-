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
    const total = subtotal + shipping;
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
        return json({ ok: false, error: "OUT_OF_STOCK" }, 409);
      }
    }

    // إنشاء الطلب
    const ins = await env.DB.prepare(
      "INSERT INTO orders (user_id, customer_name, phone, address, governorate, subtotal, shipping, total, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)"
    ).bind(user.id, name, phone, address, governorate, subtotal, shipping, total, now).run();

    const orderId = ins && ins.meta ? ins.meta.last_row_id : null;
    if (!orderId) {
      throw new Error("Failed to obtain inserted order id");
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
        orderId, name, phone, address, governorate, subtotal, shipping, total, items,
      });
    } catch (emailErr) {
      console.error("Order email notification failed:", emailErr);
    }

    return json({ ok: true, id: orderId, total, shipping }, 200);
  } catch (e) {
    console.error("Order POST error:", e && e.message ? e.message : e);
    return json({ ok: false, error: (e && e.message) ? e.message : String(e) }, 500);
  }
}
