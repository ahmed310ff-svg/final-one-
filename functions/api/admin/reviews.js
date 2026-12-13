import { json, readBody } from "../../../lib/auth.js";
import { logAdmin } from "../../../lib/admin-audit.js";
export async function onRequestGet({request,env}){
 try{const u=new URL(request.url),q=String(u.searchParams.get("q")||"").trim().slice(0,80),page=Math.max(1,parseInt(u.searchParams.get("page"),10)||1),limit=25,offset=(page-1)*limit;
 const where=q?" WHERE (p.name_ar LIKE ? OR r.comment LIKE ? OR u.phone LIKE ?)":"",b=q?[`%${q}%`,`%${q}%`,`%${q}%`]:[];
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
 await env.DB.prepare("DELETE FROM reviews WHERE id=?").bind(id).run();
 await logAdmin(env,data,"review_delete","review",id);
 if(prod?.group_key){const agg=await env.DB.prepare("SELECT AVG(r.rating) avg_r,COUNT(*) cnt FROM reviews r JOIN products p ON p.id=r.product_id WHERE p.group_key=?").bind(prod.group_key).first();await env.DB.prepare("UPDATE products SET rating_avg=?,reviews_count=? WHERE group_key=?").bind(Number(agg?.avg_r)||0,Number(agg?.cnt)||0,prod.group_key).run();}
 return json({ok:true});
 }catch(e){console.error(e);return json({ok:false,error:"SERVER_ERROR"},500)}
}
export async function onRequestDelete({request,env,data}){return onRequestPost({request,env,data})}
