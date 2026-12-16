import { json } from "../../../lib/auth.js";
const STATUSES = ["pending", "confirmed", "processing", "shipped", "out_for_delivery", "delivered", "returned", "cancelled"];
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const q = String(url.searchParams.get("q") || "").trim().slice(0,80);
    const page = Math.max(1, parseInt(url.searchParams.get("page"), 10) || 1);
    const limit = 20, offset = (page - 1) * limit;
    const where = [], binds = [];
    if (status === "ordered") { where.push("status IN (?,?,?)"); binds.push("pending","confirmed","processing"); }
    else if (status && STATUSES.includes(status)) { where.push("status = ?"); binds.push(status); }
    if (q) { const like=`%${q.replace(/[\\%_]/g, c => "\\" + c)}%`; where.push("(CAST(id AS TEXT) LIKE ? ESCAPE '\\' OR customer_name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\')"); binds.push(like,like,like); }
    const clause = where.length ? " WHERE " + where.join(" AND ") : "";
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders"+clause).bind(...binds).first();
    const { results } = await env.DB.prepare("SELECT id,user_id,customer_name,phone,address,subtotal,shipping,total,status,created_at FROM orders"+clause+" ORDER BY id DESC LIMIT ? OFFSET ?").bind(...binds,limit,offset).all();
    return json({ ok:true, orders:results||[], page, limit, total:total?.n||0, pages:Math.max(1,Math.ceil((total?.n||0)/limit)) });
  } catch(e) { console.error(e); return json({ok:false,error:"SERVER_ERROR"},500); }
}
