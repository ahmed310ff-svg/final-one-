import { logAdmin } from "../../../lib/admin-audit.js";
import { json, readBody, randomHex } from "../../../lib/auth.js";
import { reviewAggregateStatements } from "../../../lib/reviews.js";

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT v.id, v.user_id, v.product_id, v.original_text, v.normalized_text,
              v.violation_type, v.created_at, v.status, v.admin_note,
              u.comment_banned_until
       FROM violations v
       LEFT JOIN users u ON u.id = v.user_id
       ORDER BY v.created_at DESC LIMIT 200`
    ).all();
    return json({ ok: true, violations: results || [] });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost({ request, env, data }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const id = parseInt(body.id, 10);
    const action = String(body.action || "").trim();

    if (!id || !action) return json({ ok: false, error: "BAD_INPUT" }, 400);

    const row = await env.DB.prepare("SELECT * FROM violations WHERE id = ?").bind(id).first();
    if (!row) return json({ ok: false, error: "NOT_FOUND" }, 404);

    if (action === "close") {
      await env.DB.prepare("UPDATE violations SET status = 'closed', admin_note = ? WHERE id = ?")
        .bind(String(body.note || "").slice(0, 300), id).run();
      await logAdmin(env,data,"violation_close","violation",id,{note:body.note||""});
      return json({ ok: true });
    }

    if (action === "unban") {
      await env.DB.prepare("UPDATE users SET comment_banned_until = 0 WHERE id = ?").bind(row.user_id).run();
      await env.DB.prepare("UPDATE violations SET status = 'closed', admin_note = ? WHERE id = ?")
        .bind("تم فك الحظر", id).run();
      await logAdmin(env,data,"user_unban_comments","user",row.user_id);
      return json({ ok: true });
    }

    if (action === "extend_ban") {
      const days = Math.max(1, Math.min(90, parseInt(body.days, 10) || 7));
      const until = Date.now() + days * 24 * 60 * 60 * 1000;
      await env.DB.prepare("UPDATE users SET comment_banned_until = ? WHERE id = ?").bind(until, row.user_id).run();
      await env.DB.prepare("UPDATE violations SET status = 'open', admin_note = ? WHERE id = ?")
        .bind(`تمديد الحظر ${days} أيام`, id).run();
      await logAdmin(env,data,"user_extend_comment_ban","user",row.user_id,{days});
      return json({ ok: true, banUntil: until });
    }

    if (action === "delete_user") {
      const tgt = await env.DB.prepare("SELECT is_admin FROM users WHERE id = ?").bind(row.user_id).first();
      if (tgt && tgt.is_admin) return json({ ok: false, error: "CANNOT_DELETE_ADMIN" }, 409);
      if (!tgt) return json({ok:false,error:"NOT_FOUND"},404);
      const {results: groups} = await env.DB.prepare("SELECT DISTINCT p.group_key FROM reviews r JOIN products p ON p.id=r.product_id WHERE r.user_id=?").bind(row.user_id).all();
      const tombstone = "deleted_" + randomHex(12);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(row.user_id),
        env.DB.prepare("DELETE FROM reviews WHERE user_id = ?").bind(row.user_id),
        env.DB.prepare("DELETE FROM wishlist WHERE user_id = ?").bind(row.user_id),
        env.DB.prepare("DELETE FROM customer_addresses WHERE user_id = ?").bind(row.user_id),
        env.DB.prepare("DELETE FROM abandoned_carts WHERE user_id = ?").bind(row.user_id),
        env.DB.prepare("DELETE FROM coupon_user_usage WHERE user_id = ?").bind(row.user_id),
        env.DB.prepare("DELETE FROM order_submit_guard WHERE user_id=?").bind(row.user_id),
        env.DB.prepare("DELETE FROM attempts WHERE key=? OR key=? OR key=? OR key LIKE ?").bind("order:"+row.user_id,"cpn:"+row.user_id,"review:"+row.user_id,"id:"+row.user_id+"|%"),
        env.DB.prepare("UPDATE orders SET user_id=? WHERE user_id=?").bind(tombstone,row.user_id),
        env.DB.prepare("UPDATE violations SET user_id=? WHERE user_id=?").bind(tombstone,row.user_id),
        env.DB.prepare("UPDATE users SET id=?,disabled=1,customer_name='',phone='' WHERE id=?").bind(tombstone,row.user_id),
        env.DB.prepare("UPDATE violations SET status = 'closed', admin_note = ? WHERE id = ?").bind("تم حذف الحساب", id),
        ...reviewAggregateStatements(env,(groups||[]).map(x=>x.group_key))
      ]);
      await logAdmin(env,data,"user_delete_from_violation","user",row.user_id);
      return json({ ok: true });
    }

    return json({ ok: false, error: "UNKNOWN_ACTION" }, 400);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
