import { logAdmin } from "../../../../lib/admin-audit.js";
import { json, readBody } from "../../../../lib/auth.js";

export async function onRequestPost({ params, request, env, data }) {
  try {
    const id = String(params.id);
    const body = await readBody(request);
    if (!body || (body.is_admin !== 0 && body.is_admin !== 1)) {
      return json({ ok: false, error: "BAD_REQUEST" }, 400);
    }
    if (data.admin.id === id && body.is_admin === 0) return json({ ok: false, error: "CANNOT_DEMOTE_SELF" }, 400);
    if (body.is_admin === 0) {
      const admins = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE is_admin=1").first();
      const target = await env.DB.prepare("SELECT is_admin FROM users WHERE id=?").bind(id).first();
      if (target?.is_admin && Number(admins?.n || 0) <= 1) return json({ok:false,error:"CANNOT_REMOVE_LAST_ADMIN"},409);
    }
    await env.DB.prepare("UPDATE users SET is_admin = ? WHERE id = ?").bind(body.is_admin, id).run();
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
    // Keep identity reserved to prevent a later signup inheriting historical orders.
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM customer_addresses WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM abandoned_carts WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM reviews WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM wishlist WHERE user_id = ?").bind(id),
      env.DB.prepare("UPDATE users SET disabled = 1, customer_name = '', phone = '' WHERE id = ?").bind(id)
    ]);
    await logAdmin(env,data,"user_delete","user",id);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
