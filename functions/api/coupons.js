import { json, readBody, getUser, countAttempts, addAttempt, purgeOldAttempts } from "../../lib/auth.js";
const codeOf = v => String(v || "").trim().toUpperCase().replace(/\s+/g, "");
async function inspectCoupon(env, userId, code, subtotal) {
  const c = await env.DB.prepare("SELECT c.*, (SELECT COUNT(*) FROM coupon_redemptions r WHERE r.coupon_id=c.id) AS uses_count FROM coupons c WHERE c.code=? AND c.active=1").bind(code).first();
  if (!c) return { error:"COUPON_INVALID" };
  const now = Date.now();
  if ((c.starts_at && now < c.starts_at) || (c.ends_at && now > c.ends_at)) return {error:"COUPON_EXPIRED"};
  if (subtotal < c.min_order) return {error:"COUPON_MIN_ORDER", min_order:c.min_order};
  if (c.usage_limit != null && c.uses_count >= c.usage_limit) return {error:"COUPON_LIMIT"};
  const used = await env.DB.prepare("SELECT uses_count AS n FROM coupon_user_usage WHERE coupon_id=? AND user_id=?").bind(c.id,userId).first();
  if (used && used.n >= c.per_user_limit) return {error:"COUPON_USER_LIMIT"};
  let discount = c.discount_type === "percent" ? Math.floor(subtotal * c.discount_value / 100) : c.discount_value;
  if (c.max_discount != null) discount = Math.min(discount,c.max_discount);
  discount = Math.max(0,Math.min(subtotal,discount));
  return {coupon:c,discount};
}
export async function onRequestPost({request,env}) {
  try {
    const user = await getUser(env,request); if(!user) return json({ok:false,error:"UNAUTHORIZED"},401);
    const b = await readBody(request); if(!b) return json({ok:false,error:"BAD_REQUEST"},400);
    const code = codeOf(b.code), subtotal = Math.floor(Number(b.subtotal));
    if(!/^[A-Z0-9_-]{3,32}$/.test(code) || !Number.isFinite(subtotal) || subtotal < 1) return json({ok:false,error:"BAD_REQUEST"},400);
    await purgeOldAttempts(env);
    const rk = "cpn:" + user.id;
    if (await countAttempts(env, rk) >= 10) return json({ok:false,error:"RATE_LIMIT"},429);
    const result = await inspectCoupon(env,user.id,code,subtotal);
    if(result.error === "COUPON_INVALID") await addAttempt(env, rk);
    if(result.error) return json({ok:false,error:result.error,min_order:result.min_order},400);
    return json({ok:true,code,discount:result.discount,discount_type:result.coupon.discount_type,discount_value:result.coupon.discount_value});
  } catch(e) { return json({ok:false,error:"SERVER_ERROR"},500); }
}
