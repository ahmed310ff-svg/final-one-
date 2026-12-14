import { logAdmin } from "../../../../lib/admin-audit.js";
import { json, readBody, randomHex } from "../../../../lib/auth.js";
import { reviewAggregateStatements } from "../../../../lib/reviews.js";

export async function onRequestPost({ params, request, env, data }) {
  try {
    const id = String(params.id);
    const body = await readBody(request);
    if (!body || (body.is_admin !== 0 && body.is_admin !== 1)) {
      return json({ ok: false, error: "BAD_REQUEST" }, 400);
    }
    if (data.admin.id === id && body.is_admin === 0) return json({ ok: false, error: "CANNOT_DEMOTE_SELF" }, 400);
    const target = await env.DB.prepare("SELECT is_admin FROM users WHERE id=?").bind(id).first();
    if (!target) return json({ok:false,error:"NOT_FOUND"},404);
    const changed = body.is_admin === 0
      ? await env.DB.prepare("UPDATE users SET is_admin=0 WHERE id=? AND is_admin=1 AND (SELECT COUNT(*) FROM users WHERE is_admin=1)>1").bind(id).run()
      : await env.DB.prepare("UPDATE users SET is_admin=1 WHERE id=?").bind(id).run();
    if (!changed.meta?.changes) {
      const current = await env.DB.prepare("SELECT is_admin FROM users WHERE id=?").bind(id).first();
      if (!current) return json({ok:false,error:"NOT_FOUND"},404);
      if (body.is_admin === 0 && current.is_admin) return json({ok:false,error:"CANNOT_REMOVE_LAST_ADMIN"},409);
    }
    await logAdmin(env,data,"user_admin_role_change","user",id,{is_admin:body.is_admin});
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestDelete({ params, env, data }) {
  try {
    const id = String(params.id);
    if (data.admin.id === id) return json({ ok: false, error: "CANNOT_DELETE_SELF" }, 400);
    const target = await env.DB.prepare("SELECT is_admin FROM users WHERE id=?").bind(id).first();
    if (target?.is_admin) {
      const admins = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE is_admin=1").first();
      if (Number(admins?.n || 0) <= 1) return json({ ok:false, error:"CANNOT_DELETE_LAST_ADMIN" },409);
    }
    if (!target) return json({ok:false,error:"NOT_FOUND"},404);
    const {results: groups} = await env.DB.prepare("SELECT DISTINCT p.group_key FROM reviews r JOIN products p ON p.id=r.product_id WHERE r.user_id=?").bind(id).all();
    const tombstone = "deleted_" + randomHex(12);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM customer_addresses WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM abandoned_carts WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM coupon_user_usage WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM reviews WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM wishlist WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM order_submit_guard WHERE user_id=?").bind(id),
      env.DB.prepare("DELETE FROM attempts WHERE key=? OR key=? OR key=? OR key LIKE ?").bind("order:"+id,"cpn:"+id,"review:"+id,"id:"+id+"|%"),
      env.DB.prepare("UPDATE orders SET user_id=? WHERE user_id=?").bind(tombstone,id),
      env.DB.prepare("UPDATE violations SET user_id=? WHERE user_id=?").bind(tombstone,id),
      env.DB.prepare("UPDATE users SET id=?,disabled=1,customer_name='',phone='' WHERE id=?").bind(tombstone,id),
      ...reviewAggregateStatements(env,(groups||[]).map(x=>x.group_key))
    ]);
    await logAdmin(env,data,"user_delete","user",id);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPatch({ params, request, env, data }) {
  try {
    const id = String(params.id || "");
    const body = await readBody(request);
    if (!id || !body || (body.disabled !== 0 && body.disabled !== 1)) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const target = await env.DB.prepare("SELECT id,is_admin,disabled FROM users WHERE id=?").bind(id).first();
    if (!target) return json({ ok: false, error: "NOT_FOUND" }, 404);
    if (target.is_admin && body.disabled === 1) return json({ ok: false, error: "CANNOT_DISABLE_ADMIN" }, 409);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET disabled=? WHERE id=?").bind(body.disabled, id),
      ...(body.disabled ? [env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(id)] : [])
    ]);
    await logAdmin(env, data, body.disabled ? "user_disable" : "user_restore", "user", id);
    return json({ ok: true, disabled: body.disabled });
  } catch (e) { return json({ ok: false, error: "SERVER_ERROR" }, 500); }
}
