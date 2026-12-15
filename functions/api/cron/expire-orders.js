import { json } from "../../../lib/auth.js";
import { releaseStatement } from "../../../lib/products.js";

export async function onRequestPost({request,env}) {
  const expected=env.CRON_SECRET;
  if(!expected || request.headers.get("Authorization")!==`Bearer ${expected}`) return json({ok:false,error:"UNAUTHORIZED"},401);
  try {
    const cutoff=Date.now()-24*60*60*1000;
    const {results: orders}=await env.DB.prepare("SELECT id,status,coupon_id,user_id FROM orders WHERE status='pending' AND created_at<=? ORDER BY created_at LIMIT 50").bind(cutoff).all();
    let expired=0;
    for(const order of orders||[]) {
      const {results:lines}=await env.DB.prepare("SELECT product_id,qty,size,color FROM order_items WHERE order_id=?").bind(order.id).all();
      const items=[];
      for(const line of lines||[]) {
        if(!line.product_id)continue;
        let product=await env.DB.prepare("SELECT id,group_key,color_name,size_stock FROM products WHERE id=?").bind(line.product_id).first();
        if(!product)continue;
        if(line.color && product.color_name!==line.color){const sibling=await env.DB.prepare("SELECT id,group_key,color_name,size_stock FROM products WHERE group_key=? AND color_name=?").bind(product.group_key,line.color).first();if(sibling)product=sibling;}
        items.push(releaseStatement(env.DB,product,line.size||"",Math.max(1,Number(line.qty)||1),order.id,"cancelled"));
      }
      const now=Date.now();
      const guard="EXISTS(SELECT 1 FROM orders WHERE id=? AND status='cancelled' AND stock_restored_at=0)";
      const statements=[env.DB.prepare("UPDATE orders SET status='cancelled',stock_restored_at=0 WHERE id=? AND status='pending' AND created_at<=?").bind(order.id,cutoff),...items];
      // تحرير استخدام الكوبون عند الانتهاء التلقائي (نفس منطق الإلغاء اليدوي) حتى لا يُحرق الكوبون على العميل.
      if (order.coupon_id) {
        statements.push(
          env.DB.prepare(`DELETE FROM coupon_redemptions WHERE order_id=? AND ${guard}`).bind(order.id,order.id),
          env.DB.prepare(`UPDATE coupons SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE id=? AND ${guard}`).bind(now,order.coupon_id,order.id),
          env.DB.prepare(`UPDATE coupon_user_usage SET uses_count=CASE WHEN uses_count>0 THEN uses_count-1 ELSE 0 END, updated_at=? WHERE coupon_id=? AND user_id=? AND ${guard}`).bind(now,order.coupon_id,order.user_id,order.id)
        );
      }
      statements.push(
        env.DB.prepare(`INSERT INTO order_status_history(order_id,old_status,new_status,note,created_at) SELECT ?, 'pending','cancelled','إلغاء تلقائي بعد 24 ساعة دون تأكيد',? WHERE ${guard}`).bind(order.id,now,order.id),
        env.DB.prepare("UPDATE orders SET stock_restored_at=1 WHERE id=? AND status='cancelled' AND stock_restored_at=0").bind(order.id));
      const result=await env.DB.batch(statements);
      if(result?.[0]?.meta?.changes===1)expired++;
    }
    return json({ok:true,expired});
  } catch(e){console.error("expire_orders",e?.stack||e);return json({ok:false,error:"SERVER_ERROR"},500);}
}
