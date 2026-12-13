import { json, readBody, getUser, normalizeDigits } from "../../lib/auth.js";

export async function onRequestGet({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok:false, error:"UNAUTHORIZED" }, 401);
    const row = await env.DB.prepare("SELECT id, customer_name, phone, created_at FROM users WHERE id=?").bind(user.id).first();
    return json({ ok:true, profile: row || { id:user.id, customer_name:"", phone:"" } });
  } catch (e) { console.error(e); return json({ ok:false, error:"SERVER_ERROR" }, 500); }
}

export async function onRequestPut({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok:false, error:"UNAUTHORIZED" }, 401);
    const body = await readBody(request);
    if (!body) return json({ ok:false, error:"BAD_REQUEST" }, 400);
    const name = String(body.customer_name || "").trim().slice(0,100);
    const phone = normalizeDigits(body.phone || "").replace(/\D/g, "");
    if (name.length < 2) return json({ ok:false, error:"BAD_NAME" }, 400);
    if (!/^01[0125]\d{8}$/.test(phone)) return json({ ok:false, error:"BAD_PHONE" }, 400);
    await env.DB.prepare("UPDATE users SET customer_name=?, phone=? WHERE id=?").bind(name, phone, user.id).run();
    return json({ ok:true, profile:{ id:user.id, customer_name:name, phone } });
  } catch (e) { console.error(e); return json({ ok:false, error:"SERVER_ERROR" }, 500); }
}
