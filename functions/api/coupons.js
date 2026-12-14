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
    const code = codeOf(b.code);
    if(!/^[A-Z0-9_-]{3,32}$/.test(code)) return json({ok:false,error:"BAD_REQUEST"},400);
    if(!Array.isArray(b.lines)||!b.lines.length||b.lines.length>20)return json({ok:false,error:"BAD_CART"},400);
    let subtotal=0; const merged=new Map();
    for(const line of b.lines){const id=Number(line?.id),qty=Number(line?.qty);if(!Number.isSafeInteger(id)||id<1||!Number.isInteger(qty)||qty<1||qty>20)return json({ok:false,error:"BAD_CART"},400);merged.set(id,(merged.get(id)||0)+qty);}
    for(const [id,qty] of merged){if(qty>20)return json({ok:false,error:"BAD_CART"},400);const p=await env.DB.prepare("SELECT price,discount FROM products WHERE id=? AND active=1").bind(id).first();if(!p)return json({ok:false,error:"BAD_CART"},400);subtotal+=Math.round(Number(p.price)*(100-Math.max(0,Math.min(90,Number(p.discount)||0)))/100)*qty;}
    if(subtotal<1)return json({ok:false,error:"EMPTY_CART"},400);
    await purgeOldAttempts(env);
    const rk = "cpn:" + user.id;
    if (await countAttempts(env, rk) >= 10) return json({ok:false,error:"RATE_LIMIT"},429);
    const result = await inspectCoupon(env,user.id,code,subtotal);
    if(result.error) await addAttempt(env, rk);
    if(result.error) return json({ok:false,error:result.error,min_order:result.min_order},400);
    return json({ok:true,code,discount:result.discount,discount_type:result.coupon.discount_type,discount_value:result.coupon.discount_value});
  } catch(e) { return json({ok:false,error:"SERVER_ERROR"},500); }
}
