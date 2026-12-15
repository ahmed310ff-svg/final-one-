import { json } from "../../../lib/auth.js";
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url), q = String(url.searchParams.get("q")||"").trim().slice(0,80);
    const page = Math.max(1,parseInt(url.searchParams.get("page"),10)||1), limit=25, offset=(page-1)*limit;
    const like=q ? `%${q.replace(/[\\%_]/g, c => "\\" + c)}%` : "";
    const where=q ? " WHERE u.id NOT LIKE 'deleted_%' AND (u.customer_name LIKE ? ESCAPE '\\' OR u.phone LIKE ? ESCAPE '\\' OR u.id LIKE ? ESCAPE '\\')" : " WHERE u.id NOT LIKE 'deleted_%'";
    const binds=q ? [like,like,like] : [];
    const total=await env.DB.prepare("SELECT COUNT(*) AS n FROM users u"+where).bind(...binds).first();
    const {results}=await env.DB.prepare(`SELECT u.id,u.customer_name,u.phone,u.is_admin,u.disabled,u.created_at,
      (SELECT COUNT(*) FROM orders o WHERE o.user_id=u.id) AS orders_count,
      (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.user_id=u.id AND o.status='delivered') AS total_spent
      FROM users u${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
    return json({ok:true,users:results||[],page,limit,total:total?.n||0,pages:Math.max(1,Math.ceil((total?.n||0)/limit))});
  } catch(e){ console.error(e); return json({ok:false,error:"SERVER_ERROR"},500); }
}
