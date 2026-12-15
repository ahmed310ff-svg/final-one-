import { json, readBody } from "../../../lib/auth.js";
import { logAdmin } from "../../../lib/admin-audit.js";
import { reviewAggregateStatements } from "../../../lib/reviews.js";
export async function onRequestGet({request,env}){
 try{const u=new URL(request.url),q=String(u.searchParams.get("q")||"").trim().slice(0,80),page=Math.max(1,parseInt(u.searchParams.get("page"),10)||1),limit=25,offset=(page-1)*limit;
 const like=q?`%${q.replace(/[\\%_]/g, c => "\\" + c)}%`:"";const where=q?" WHERE (p.name_ar LIKE ? ESCAPE '\\' OR r.comment LIKE ? ESCAPE '\\' OR u.phone LIKE ? ESCAPE '\\')":"",b=q?[like,like,like]:[];
 const total=await env.DB.prepare("SELECT COUNT(*) n FROM reviews r JOIN products p ON p.id=r.product_id LEFT JOIN users u ON u.id=r.user_id"+where).bind(...b).first();
 const {results}=await env.DB.prepare(`SELECT r.id,r.product_id,r.user_id,r.rating,r.comment,r.created_at,p.name_ar,p.color_name,u.customer_name,u.phone FROM reviews r JOIN products p ON p.id=r.product_id LEFT JOIN users u ON u.id=r.user_id${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`).bind(...b,limit,offset).all();
 return json({ok:true,reviews:results||[],page,pages:Math.max(1,Math.ceil((total?.n||0)/limit)),total:total?.n||0});
 }catch(e){console.error(e);return json({ok:false,error:"SERVER_ERROR"},500)}
}
export async function onRequestPost({request,env,data}){
 try{const b=await readBody(request),id=Number(b?.id);if(!Number.isInteger(id)||id<1)return json({ok:false,error:"BAD_ID"},400);
 const old=await env.DB.prepare("SELECT product_id FROM reviews WHERE id=?").bind(id).first();
 if(!old)return json({ok:false,error:"NOT_FOUND"},404);
 const prod=await env.DB.prepare("SELECT group_key FROM products WHERE id=?").bind(old.product_id).first();
 await env.DB.batch([env.DB.prepare("DELETE FROM reviews WHERE id=?").bind(id), ...reviewAggregateStatements(env,prod?.group_key?[prod.group_key]:[])]);
 await logAdmin(env,data,"review_delete","review",id);
 return json({ok:true});
 }catch(e){console.error(e);return json({ok:false,error:"SERVER_ERROR"},500)}
}
export async function onRequestDelete({request,env,data}){return onRequestPost({request,env,data})}
