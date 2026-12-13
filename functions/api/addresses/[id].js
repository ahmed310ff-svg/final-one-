import { json, readBody, getUser, normalizeDigits, hasGov } from "../../../lib/auth.js";

export async function onRequestPatch({ request, env, params }) {
  try {
    const user = await getUser(env, request);
    if (!user) return json({ ok:false, error:"UNAUTHORIZED" }, 401);
    const id = parseInt(params.id, 10);
    const body = await readBody(request);
    if (!id || !body) return json({ ok:false, error:"BAD_REQUEST" }, 400);
    const owned = await env.DB.prepare("SELECT id,label,customer_name,phone,governorate,address FROM customer_addresses WHERE id=? AND user_id=?").bind(id,user.id).first();
    if (!owned) return json({ ok:false, error:"NOT_FOUND" }, 404);

    // تعديل بيانات العنوان (أي حقل مُرسل فقط)
    const has = k => Object.prototype.hasOwnProperty.call(body, k);
    if (has("label") || has("customer_name") || has("phone") || has("governorate") || has("address")) {
      const label = has("label") ? String(body.label || "المنزل").trim().slice(0,30) : owned.label;
      const name = has("customer_name") ? String(body.customer_name || "").trim().slice(0,100) : owned.customer_name;
      const phone = has("phone") ? normalizeDigits(body.phone || "").replace(/\D/g, "") : owned.phone;
      const governorate = has("governorate") ? String(body.governorate || "").trim() : owned.governorate;
      const address = has("address") ? String(body.address || "").trim().slice(0,300) : owned.address;
      if (name.length < 2) return json({ ok:false, error:"BAD_NAME" }, 400);
      if (!/^01[0125]\d{8}$/.test(phone)) return json({ ok:false, error:"BAD_PHONE" }, 400);
      if (!hasGov(governorate) || address.length < 5) return json({ ok:false, error:"BAD_ADDRESS" }, 400);
      await env.DB.prepare("UPDATE customer_addresses SET label=?, customer_name=?, phone=?, governorate=?, address=?, updated_at=? WHERE id=? AND user_id=?")
        .bind(label,name,phone,governorate,address,Date.now(),id,user.id).run();
    }
    if (body.is_default) {
      await env.DB.prepare("UPDATE customer_addresses SET is_default=0 WHERE user_id=?").bind(user.id).run();
      await env.DB.prepare("UPDATE customer_addresses SET is_default=1, updated_at=? WHERE id=? AND user_id=?").bind(Date.now(),id,user.id).run();
    }
    return json({ ok:true });
  } catch (e) { console.error(e); return json({ ok:false, error:"SERVER_ERROR" }, 500); }
}

export async function onRequestDelete({ request, env, params }) {
  try {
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
  } catch (e) { console.error(e); return json({ ok:false, error:"SERVER_ERROR" }, 500); }
}
