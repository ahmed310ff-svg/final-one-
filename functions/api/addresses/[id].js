import { json, readBody, getUser, normalizeDigits, GOVERNORATES } from "../../../lib/auth.js";

export async function onRequestPatch({ request, env, params }) {
  const user = await getUser(env, request);
  if (!user) return json({ ok:false, error:"UNAUTHORIZED" }, 401);
  const id = parseInt(params.id, 10);
  const body = await readBody(request);
  if (!id || !body) return json({ ok:false, error:"BAD_REQUEST" }, 400);
  const owned = await env.DB.prepare("SELECT id FROM customer_addresses WHERE id=? AND user_id=?").bind(id,user.id).first();
  if (!owned) return json({ ok:false, error:"NOT_FOUND" }, 404);
  if (body.is_default) {
    await env.DB.prepare("UPDATE customer_addresses SET is_default=0 WHERE user_id=?").bind(user.id).run();
    await env.DB.prepare("UPDATE customer_addresses SET is_default=1, updated_at=? WHERE id=? AND user_id=?").bind(Date.now(),id,user.id).run();
  }
  return json({ ok:true });
}

export async function onRequestDelete({ request, env, params }) {
  const user = await getUser(env, request);
  if (!user) return json({ ok:false, error:"UNAUTHORIZED" }, 401);
  const id = parseInt(params.id, 10);
  if (!id) return json({ ok:false, error:"BAD_ID" }, 400);
  const existing = await env.DB.prepare("SELECT is_default FROM customer_addresses WHERE id=? AND user_id=?").bind(id,user.id).first();
  if (!existing) return json({ ok:false, error:"NOT_FOUND" }, 404);
  await env.DB.prepare("DELETE FROM customer_addresses WHERE id=? AND user_id=?").bind(id,user.id).run();
  if (existing.is_default) {
    const next = await env.DB.prepare("SELECT id FROM customer_addresses WHERE user_id=? ORDER BY updated_at DESC LIMIT 1").bind(user.id).first();
    if (next) await env.DB.prepare("UPDATE customer_addresses SET is_default=1 WHERE id=? AND user_id=?").bind(next.id,user.id).run();
  }
  return json({ ok:true });
}
