import { json, readBody, getUser, countAttempts, addAttempt, purgeOldAttempts } from "../../lib/auth.js";
import { moderateComment } from "../../lib/moderation.js";

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const productId = parseInt(url.searchParams.get("product_id"), 10);
    if (!productId) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const { results } = await env.DB.prepare(
      `SELECT rating, comment, created_at, user_id FROM reviews WHERE product_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(productId).all();

    return json({
      ok: true,
      reviews: (results || []).map(x => ({
        rating: x.rating,
        comment: x.comment || "",
        created_at: x.created_at,
        user: String(x.user_id || "").slice(0, 3) + "****" + String(x.user_id || "").slice(-2),
        verified: true // يمكن ربطه بطلب فعلي لاحقاً
      }))
    });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok: false, error: "UNAUTHORIZED" }, 401);

    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const productId = parseInt(body.product_id, 10);
    const rating = parseInt(body.rating, 10);
    const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 500) : "";

    if (!productId || rating < 1 || rating > 5) {
      return json({ ok: false, error: "BAD_INPUT" }, 400);
    }

    // Rate limit: أقصى 5 محاولات تقييم في 10 دقائق
    await purgeOldAttempts(env);
    const rateKey = "review:" + user.id;
    if (await countAttempts(env, rateKey) >= 5) {
      return json({ ok: false, error: "RATE_LIMIT" }, 429);
    }

    const product = await env.DB.prepare("SELECT id FROM products WHERE id = ? AND active = 1").bind(productId).first();
    if (!product) return json({ ok: false, error: "NOT_FOUND" }, 404);

    // يجب أن يكون قد اشترى المنتج سابقاً
    const bought = await env.DB.prepare(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'cancelled' LIMIT 1`
    ).bind(user.id, productId).first();
    if (!bought) return json({ ok: false, error: "MUST_PURCHASE" }, 403);

    // طبقة الإشراف: فلترة + حظر أسبوعي عند المخالفة
    const mod = await moderateComment(env, {
      userId: user.id,
      productId,
      text: comment
    });
    if (!mod.allowed) {
      await addAttempt(env, rateKey);
      if (mod.error === "COMMENT_BANNED") {
        return json({
          ok: false,
          error: "COMMENT_BANNED",
          remainingDays: mod.remainingDays || 7,
          message: `تم إيقاف إمكانية التعليق مؤقتاً. متبقي تقريباً ${mod.remainingDays || 7} أيام.`
        }, 403);
      }
      if (mod.error === "COMMENT_REJECTED") {
        return json({
          ok: false,
          error: "COMMENT_REJECTED",
          remainingDays: 7,
          message: "تم رفض التعليق لمخالفته قواعد المحتوى. تم إيقاف إمكانية التعليق لمدة 7 أيام."
        }, 403);
      }
      if (mod.error === "COMMENT_TOO_SHORT") {
        return json({ ok: false, error: "COMMENT_TOO_SHORT", message: "التعليق قصير جداً (حد أدنى 3 أحرف)." }, 400);
      }
      if (mod.error === "COMMENT_TOO_LONG") {
        return json({ ok: false, error: "COMMENT_TOO_LONG", message: "التعليق طويل جداً (حد أقصى 500 حرف)." }, 400);
      }
      return json({ ok: false, error: mod.error || "REJECTED" }, 403);
    }

    // تقييم/تعليق واحد لكل مستخدم على نفس المنتج (upsert)
    await env.DB.prepare(
      `INSERT INTO reviews (product_id, user_id, rating, comment, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(product_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = excluded.created_at`
    ).bind(productId, user.id, rating, comment, Date.now()).run();

    await addAttempt(env, rateKey);

    // إعادة حساب المتوسط
    const agg = await env.DB.prepare(
      "SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE product_id = ?"
    ).bind(productId).first();

    await env.DB.prepare(
      "UPDATE products SET rating_avg = ?, reviews_count = ? WHERE id = ?"
    ).bind(Number(agg.avg_r) || 0, Number(agg.cnt) || 0, productId).run();

    return json({
      ok: true,
      rating_avg: Number(agg.avg_r) || 0,
      reviews_count: Number(agg.cnt) || 0
    });
  } catch (e) {
    console.error("Review POST error:", e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
