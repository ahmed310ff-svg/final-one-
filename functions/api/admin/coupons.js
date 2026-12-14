import { logAdmin } from "../../../lib/admin-audit.js";
import { json, readBody } from "../../../lib/auth.js";

const TYPES = ["percent", "fixed"];
const parseCouponDate = (value, endOfDay = false) => {
  if (!value) return null;
  const raw = String(value).trim();
  const normalized = endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + "T23:59:59.999Z" : raw;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
};

const cleanCode = v => String(v || "").trim().toUpperCase().replace(/\s+/g, "");

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(`
      SELECT c.*,
      (SELECT COALESCE(SUM(r.discount_amount),0) FROM coupon_redemptions r WHERE r.coupon_id=c.id) AS total_discount
      FROM coupons c ORDER BY c.created_at DESC
    `).all();
    return json({ ok: true, coupons: results || [] });
  } catch (e) { return json({ ok:false, error:"SERVER_ERROR" }, 500); }
}

export async function onRequestPost({ request, env, data }) {
  try {
    const b = await readBody(request);
    if (!b) return json({ok:false,error:"BAD_REQUEST"},400);
    const code = cleanCode(b.code);
    const type = TYPES.includes(b.discount_type) ? b.discount_type : "percent";
    const value = Math.floor(Number(b.discount_value));
    const min = Math.max(0, Math.floor(Number(b.min_order) || 0));
    const max = b.max_discount === "" || b.max_discount == null ? null : Math.max(0, Math.floor(Number(b.max_discount)));
    const limit = b.usage_limit === "" || b.usage_limit == null ? null : Math.max(1, Math.floor(Number(b.usage_limit)));
    const perUser = Math.max(1, Math.floor(Number(b.per_user_limit) || 1));
    const starts = parseCouponDate(b.starts_at, false);
    const ends = parseCouponDate(b.ends_at, true);
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return json({ok:false,error:"INVALID_CODE"},400);
    if (!Number.isFinite(value) || value < 1 || (type === "percent" && value > 90)) return json({ok:false,error:"INVALID_VALUE"},400);
    if (type === "fixed" && value > 1000000) return json({ok:false,error:"INVALID_VALUE"},400);
    if (max !== null && (!Number.isFinite(max) || max < 1)) return json({ok:false,error:"INVALID_MAX"},400);
    if (limit !== null && (!Number.isFinite(limit) || limit < 1)) return json({ok:false,error:"INVALID_LIMIT"},400);
    if ((starts !== null && !Number.isFinite(starts)) || (ends !== null && !Number.isFinite(ends)) || (starts !== null && ends !== null && ends <= starts)) return json({ok:false,error:"INVALID_DATES"},400);
    const now = Date.now();
    const result = await env.DB.prepare(`INSERT INTO coupons
      (code, discount_type, discount_value, min_order, max_discount, usage_limit, per_user_limit, starts_at, ends_at, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(code,type,value,min,max,limit,perUser,starts,ends,b.active === false ? 0 : 1,now,now).run();
    await logAdmin(env,data,"coupon_create","coupon",result.meta.last_row_id,{code});
    return json({ok:true,id:result.meta.last_row_id});
  } catch (e) {
    if (String(e && e.message).toLowerCase().includes("unique")) return json({ok:false,error:"CODE_EXISTS"},409);
    return json({ok:false,error:"SERVER_ERROR"},500);
  }
}
