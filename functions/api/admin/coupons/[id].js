import { logAdmin } from "../../../../lib/admin-audit.js";
import { json, readBody } from "../../../../lib/auth.js";
const parseCouponDate = (value, endOfDay = false) => {
  if (!value) return null;
  const raw = String(value).trim();
  const normalized = endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + "T23:59:59.999Z" : raw;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
};

export async function onRequestPost({request,env,params,data}){try{const id=Number(params.id);if(!Number.isInteger(id)||id<1)return json({ok:false,error:"BAD_ID"},400);const b=await readBody(request);if(!b)return json({ok:false,error:"BAD_REQUEST"},400);
 if(Object.keys(b).length===1&&typeof b.active!=="undefined"){if(typeof b.active!=="boolean"&&b.active!==0&&b.active!==1)return json({ok:false,error:"BAD_VALUE"},400);const r=await env.DB.prepare("UPDATE coupons SET active=?,updated_at=? WHERE id=?").bind(b.active?1:0,Date.now(),id).run();if(r.meta.changes)await logAdmin(env,data,"coupon_toggle","coupon",id,{active:!!b.active});return r.meta.changes?json({ok:true}):json({ok:false,error:"NOT_FOUND"},404)}
 const code=String(b.code||"").trim().toUpperCase().replace(/\s+/g,"");const type=["percent","fixed"].includes(b.discount_type)?b.discount_type:"percent";const value=Math.floor(Number(b.discount_value)),min=Math.max(0,Math.floor(Number(b.min_order)||0)),max=b.max_discount===""||b.max_discount==null?null:Math.floor(Number(b.max_discount)),limit=b.usage_limit===""||b.usage_limit==null?null:Math.floor(Number(b.usage_limit)),per=Math.max(1,Math.floor(Number(b.per_user_limit)||1)),start=parseCouponDate(b.starts_at,false),end=parseCouponDate(b.ends_at,true);
 if(!/^[A-Z0-9_-]{3,32}$/.test(code)||!Number.isFinite(value)||value<1||(type==="percent"&&value>90)||(max!==null&&(!Number.isFinite(max)||max<1))||(limit!==null&&(!Number.isFinite(limit)||limit<1))||(start!==null&&!Number.isFinite(start))||(end!==null&&!Number.isFinite(end))||(start!==null&&end!==null&&end<=start))return json({ok:false,error:"INVALID_DATA"},400);
 const r=await env.DB.prepare("UPDATE coupons SET code=?,discount_type=?,discount_value=?,min_order=?,max_discount=?,usage_limit=?,per_user_limit=?,starts_at=?,ends_at=?,updated_at=? WHERE id=?").bind(code,type,value,min,max,limit,per,start,end,Date.now(),id).run();if(r.meta.changes)await logAdmin(env,data,"coupon_update","coupon",id,{code});return r.meta.changes?json({ok:true}):json({ok:false,error:"NOT_FOUND"},404)
 }catch(e){if(String(e?.message||"").toLowerCase().includes("unique"))return json({ok:false,error:"CODE_EXISTS"},409);console.error(e);return json({ok:false,error:"SERVER_ERROR"},500)}}
export async function onRequestDelete({env,params,data}){try{const id=Number(params.id);if(!Number.isInteger(id)||id<1)return json({ok:false,error:"BAD_ID"},400);const used=await env.DB.prepare("SELECT COUNT(*) n FROM coupon_redemptions WHERE coupon_id=?").bind(id).first();if(used?.n)return json({ok:false,error:"COUPON_USED_DISABLE_INSTEAD"},409);const r=await env.DB.prepare("DELETE FROM coupons WHERE id=?").bind(id).run();if(r.meta.changes)await logAdmin(env,data,"coupon_delete","coupon",id);return r.meta.changes?json({ok:true}):json({ok:false,error:"NOT_FOUND"},404)}catch(e){return json({ok:false,error:"SERVER_ERROR"},500)}}
