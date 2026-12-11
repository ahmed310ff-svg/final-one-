import { json, readBody } from "../../../../lib/auth.js";
export async function onRequestPost({ request, env, params }) {
  try {
    const id = Number(params.id); if (!Number.isInteger(id) || id < 1) return json({ok:false,error:"BAD_ID"},400);
    const b = await readBody(request); if (!b) return json({ok:false,error:"BAD_REQUEST"},400);
    if (typeof b.active !== "boolean" && b.active !== 0 && b.active !== 1) return json({ok:false,error:"BAD_VALUE"},400);
    const r = await env.DB.prepare("UPDATE coupons SET active=?, updated_at=? WHERE id=?").bind(b.active ? 1 : 0,Date.now(),id).run();
    return r.meta.changes ? json({ok:true}) : json({ok:false,error:"NOT_FOUND"},404);
  } catch(e) { return json({ok:false,error:"SERVER_ERROR"},500); }
}
export async function onRequestDelete({ env, params }) {
  try {
    const id = Number(params.id); if (!Number.isInteger(id) || id < 1) return json({ok:false,error:"BAD_ID"},400);
    const used = await env.DB.prepare("SELECT COUNT(*) AS n FROM coupon_redemptions WHERE coupon_id=?").bind(id).first();
    if (used && used.n) return json({ok:false,error:"COUPON_USED_DISABLE_INSTEAD"},409);
    const r = await env.DB.prepare("DELETE FROM coupons WHERE id=?").bind(id).run();
    return r.meta.changes ? json({ok:true}) : json({ok:false,error:"NOT_FOUND"},404);
  } catch(e) { return json({ok:false,error:"SERVER_ERROR"},500); }
}
