import { json, readBody, getUser, countAttempts, addAttempt, purgeOldAttempts } from "../../lib/auth.js";
import { moderateComment } from "../../lib/moderation.js";

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const productId = parseInt(url.searchParams.get("product_id"), 10);
    if (!productId) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    // التقييمات مشتركة بين كل ألوان نفس المنتج
    const { results } = await env.DB.prepare(
      `SELECT rating, comment, created_at, user_id FROM reviews
       WHERE product_id IN (SELECT id FROM products WHERE group_key = (SELECT group_key FROM products WHERE id = ?))
       ORDER BY created_at DESC LIMIT 50`
    ).bind(productId).all();

    return json({
      ok: true,
      reviews: (results || []).map(x => ({
        rating: x.rating,
        comment: x.comment || "",
        created_at: x.created_at,
        user: "عميل موثّق",
        verified: true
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
    const rating = Number(body.rating);
    const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 500) : "";

    if (!productId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return json({ ok: false, error: "BAD_INPUT" }, 400);
    }

    // Rate limit: أقصى 5 محاولات تقييم في 10 دقائق
    await purgeOldAttempts(env);
    const rateKey = "review:" + user.id;
    if (await countAttempts(env, rateKey) >= 5) {
      return json({ ok: false, error: "RATE_LIMIT" }, 429);
    }

    const product = await env.DB.prepare("SELECT id, group_key FROM products WHERE id = ?").bind(productId).first();
    if (!product) return json({ ok: false, error: "NOT_FOUND" }, 404);
    const groupKey = product.group_key;
    // رقم المرجع للمجموعة = أصغر id فيها (التقييم يُحفظ عليه مرة واحدة لكل عميل)
    const primary = await env.DB.prepare("SELECT MIN(id) AS id FROM products WHERE group_key = ?").bind(groupKey).first();
    const reviewId = (primary && primary.id) || productId;

    // التقييم متاح فقط بعد تسليم طلب يحتوي أي لون من نفس المنتج
    const bought = await env.DB.prepare(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND o.status = 'delivered'
         AND oi.product_id IN (SELECT id FROM products WHERE group_key = ?) LIMIT 1`
    ).bind(user.id, groupKey).first();
    if (!bought) return json({ ok: false, error: "MUST_PURCHASE" }, 403);

    // طبقة الإشراف: فلترة مع تصعيد تدريجي للعقوبة عند تكرار المخالفات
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
          banned: !!mod.banned,
          remainingDays: mod.remainingDays || 0,
          message: mod.banned
            ? `تم رفض التعليق وتطبيق إيقاف مؤقت لمدة ${mod.remainingDays} يوم حسب سجل المخالفات.`
            : "تم رفض التعليق لمخالفته قواعد المحتوى. تكرار المخالفات قد يؤدي إلى إيقاف التعليق مؤقتاً."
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
    await env.DB.batch([
      // أي تقييم قديم لنفس العميل على لون آخر من نفس المنتج يُستبدل بتقييم واحد
      env.DB.prepare(
        "DELETE FROM reviews WHERE user_id = ? AND product_id != ? AND product_id IN (SELECT id FROM products WHERE group_key = ?)"
      ).bind(user.id, reviewId, groupKey),
      env.DB.prepare(
        `INSERT INTO reviews (product_id, user_id, rating, comment, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(product_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = excluded.created_at`
      ).bind(reviewId, user.id, rating, comment, Date.now()),
      env.DB.prepare(`UPDATE products SET
        rating_avg=COALESCE((SELECT AVG(r.rating) FROM reviews r JOIN products p ON p.id=r.product_id WHERE p.group_key=?),0),
        reviews_count=(SELECT COUNT(*) FROM reviews r JOIN products p ON p.id=r.product_id WHERE p.group_key=?)
        WHERE group_key=?`).bind(groupKey,groupKey,groupKey)
    ]);

    await addAttempt(env, rateKey);

    const agg = await env.DB.prepare(
      "SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE product_id IN (SELECT id FROM products WHERE group_key = ?)"
    ).bind(groupKey).first();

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
