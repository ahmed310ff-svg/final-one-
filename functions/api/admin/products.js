import { json, readBody } from "../../../lib/auth.js";
import { logAdmin } from "../../../lib/admin-audit.js";
import { adminRow, newGroupKey, readProductInput, checkGroupRules, PRODUCT_COLUMNS } from "../../../lib/products.js";

const ERR_STATUS = { DUPLICATE_COLOR: 409, COLOR_REQUIRED: 400 };

// لوحة التحكم: كل صف = منتج مستقل (لون واحد) بمقاساته ومخزونه وصوره وسعره.
export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT ${PRODUCT_COLUMNS} FROM products ORDER BY created_at, id`
    ).all();
    return json({ ok: true, products: (results || []).map(adminRow) });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost({ request, env, data }) {
  try {
    const body = await readBody(request, 60000);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const parsed = readProductInput(body);
    if (parsed.error) return json({ ok: false, error: parsed.error, detail: parsed.detail }, 400);
    const v = parsed.value;
    if (!v.group_key) v.group_key = newGroupKey();

    const ruleErr = await checkGroupRules(env, v.group_key, v.color_name, 0);
    if (ruleErr) return json({ ok: false, error: ruleErr }, ERR_STATUS[ruleErr] || 400);

    const ins = await env.DB.prepare(
      `INSERT INTO products (group_key, color_name, color_hex, name_ar, name_en, category, price, discount, emoji, bg_color,
         active, stock, size_stock, image_url, images, description_ar, description_en, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      v.group_key, v.color_name, v.color_hex, v.name_ar, v.name_en, v.category, v.price, v.discount, v.emoji, v.bg_color,
      v.active, v.stock, v.size_stock, v.image_url, v.images, v.description_ar, v.description_en, v.sort_order, Date.now()
    ).run();

    await logAdmin(env,data,"product_create","product",ins.meta.last_row_id,{name:v.name_ar,color:v.color_name});
    return json({ ok: true, id: ins.meta.last_row_id, group_key: v.group_key });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
