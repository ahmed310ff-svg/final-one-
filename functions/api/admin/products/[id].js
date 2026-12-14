import { json, readBody } from "../../../../lib/auth.js";
import { logAdmin } from "../../../../lib/admin-audit.js";
import { readProductInput, checkGroupRules, PRODUCT_COLUMNS } from "../../../../lib/products.js";

const ERR_STATUS = { DUPLICATE_COLOR: 409, COLOR_REQUIRED: 400 };

export async function onRequestPut({ request, env, params, data }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "NOT_FOUND" }, 404);

    const body = await readBody(request, 60000);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    // تفعيل/إخفاء سريع بدون إعادة إرسال المنتج كله
    if (Object.keys(body).length === 1 && Object.prototype.hasOwnProperty.call(body, "active")) {
      const activeOnly = body.active === 0 || body.active === false ? 0 : 1;
      const changed = await env.DB.prepare("UPDATE products SET active = ? WHERE id = ?").bind(activeOnly, id).run();
      if (!changed.meta.changes) return json({ ok: false, error: "NOT_FOUND" }, 404);
      await logAdmin(env,data,"product_visibility","product",id,{active:!!activeOnly});
      return json({ ok: true });
    }

    const existing = await env.DB.prepare(`SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ?`).bind(id).first();
    if (!existing) return json({ ok: false, error: "NOT_FOUND" }, 404);

    const parsed = readProductInput(body, existing);
    if (parsed.error) return json({ ok: false, error: parsed.error, detail: parsed.detail }, 400);
    const v = parsed.value;
    if (!v.group_key) v.group_key = existing.group_key;

    const ruleErr = await checkGroupRules(env, v.group_key, v.color_name, id);
    if (ruleErr) return json({ ok: false, error: ruleErr }, ERR_STATUS[ruleErr] || 400);

    const r = await env.DB.prepare(
      `UPDATE products SET group_key=?, color_name=?, color_hex=?, name_ar=?, name_en=?, category=?, price=?, discount=?,
         emoji=?, bg_color=?, active=?, stock=?, size_stock=?, image_url=?, images=?, description_ar=?, description_en=?, sort_order=?
       WHERE id=? AND stock=? AND size_stock=?`
    ).bind(
      v.group_key, v.color_name, v.color_hex, v.name_ar, v.name_en, v.category, v.price, v.discount,
      v.emoji, v.bg_color, v.active, v.stock, v.size_stock, v.image_url, v.images, v.description_ar, v.description_en, v.sort_order,
      id, existing.stock, existing.size_stock
    ).run();

    if (!r.meta.changes) {
      const stillThere = await env.DB.prepare("SELECT id FROM products WHERE id=?").bind(id).first();
      return stillThere
        ? json({ok:false,error:"INVENTORY_CHANGED_RELOAD"},409)
        : json({ ok: false, error: "NOT_FOUND" }, 404);
    }
    await logAdmin(env,data,"product_update","product",id,{name:v.name_ar,color:v.color_name,price:v.price,stock:v.stock});
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost(context) {
  return onRequestPut(context);
}

// حذف: لو المنتج لم يُطلب أبدًا يُحذف نهائيًا، وإلا يُخفى للحفاظ على سجل الطلبات.
export async function onRequestDelete({ env, params, data }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "NOT_FOUND" }, 404);
    const exists = await env.DB.prepare("SELECT id FROM products WHERE id=?").bind(id).first();
    if (!exists) return json({ok:false,error:"NOT_FOUND"},404);
    const used = await env.DB.prepare("SELECT 1 FROM order_items WHERE product_id = ? UNION ALL SELECT 1 FROM reviews WHERE product_id = ? LIMIT 1").bind(id, id).first();
    if (used) {
      await env.DB.prepare("UPDATE products SET active = 0 WHERE id = ?").bind(id).run();
      await logAdmin(env,data,"product_hide","product",id);
      return json({ ok: true, hidden: true });
    }
    const media = await env.DB.prepare("SELECT image_url,images FROM products WHERE id=?").bind(id).first();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM wishlist WHERE product_id = ?").bind(id),
      env.DB.prepare("DELETE FROM products WHERE id = ?").bind(id),
    ]);
    // احذف فقط مفاتيح R2 التي لم تعد مستخدمة في أي منتج آخر.
    if (env.IMAGES && env.R2_PUBLIC_URL && media) {
      const urls = new Set([media.image_url || ""]);
      try { for (const u of JSON.parse(media.images || "[]")) if (typeof u === "string") urls.add(u); } catch (_) {}
      const base = env.R2_PUBLIC_URL.replace(/\/$/, "") + "/";
      for (const url of urls) {
        if (!url.startsWith(base)) continue;
        const key = url.slice(base.length).split(/[?#]/)[0];
        if (!key || !key.startsWith("products/")) continue;
        const stillUsed = await env.DB.prepare("SELECT 1 FROM products WHERE image_url=? OR images LIKE ? LIMIT 1").bind(url, `%${url}%`).first();
        if (!stillUsed) { try { await env.IMAGES.delete(key); } catch (e) { console.error("R2 orphan cleanup failed",key,e); } }
      }
    }
    await logAdmin(env,data,"product_delete","product",id);
    return json({ ok: true, deleted: true });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
