import { json, readBody, getUser, normalizeDigits, hasGov } from "../../lib/auth.js";

export async function onRequestGet({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok:false, error:"UNAUTHORIZED" }, 401);
    const { results } = await env.DB.prepare("SELECT id,label,customer_name,phone,governorate,address,is_default,created_at FROM customer_addresses WHERE user_id=? ORDER BY is_default DESC, updated_at DESC").bind(user.id).all();
    return json({ ok:true, addresses:results || [] });
  } catch (e) { console.error(e); return json({ ok:false, error:"SERVER_ERROR" }, 500); }
}

export async function onRequestPost({ request, env }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok:false, error:"UNAUTHORIZED" }, 401);
    const b = await readBody(request);
    if (!b) return json({ ok:false, error:"BAD_REQUEST" }, 400);
    const label = String(b.label || "المنزل").trim().slice(0,30);
    const name = String(b.customer_name || "").trim().slice(0,100);
    const phone = normalizeDigits(b.phone || "").replace(/\D/g, "");
    const governorate = String(b.governorate || "").trim();
    const address = String(b.address || "").trim().slice(0,300);
    if (name.length < 2) return json({ ok:false,error:"BAD_NAME" },400);
    if (!/^01[0125]\d{8}$/.test(phone)) return json({ ok:false,error:"BAD_PHONE" },400);
    if (!hasGov(governorate) || address.length < 5) return json({ ok:false,error:"BAD_ADDRESS" },400);
    const now=Date.now();
    const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM customer_addresses WHERE user_id=?").bind(user.id).first();
    if ((count?.n || 0) >= 10) return json({ok:false,error:"ADDRESS_LIMIT"},400);
    const makeDefault = b.is_default || !(count?.n);
    if (makeDefault) await env.DB.prepare("UPDATE customer_addresses SET is_default=0 WHERE user_id=?").bind(user.id).run();
    const res=await env.DB.prepare("INSERT INTO customer_addresses (user_id,label,customer_name,phone,governorate,address,is_default,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(user.id,label,name,phone,governorate,address,makeDefault?1:0,now,now).run();
    return json({ok:true,id:res.meta?.last_row_id});
  } catch (e) { console.error(e); return json({ ok:false, error:"SERVER_ERROR" }, 500); }
}
