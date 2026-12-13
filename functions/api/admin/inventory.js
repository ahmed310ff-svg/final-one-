import { json, readBody } from "../../../lib/auth.js";
import { parseSizeStock, sumStock } from "../../../lib/products.js";

const SIZE_RE = /^[^"\\\u0000-\u001f]{1,12}$/;
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare("SELECT id,name_ar,name_en,color_name,stock,size_stock,active FROM products ORDER BY name_ar,color_name").all();
    const logs = await env.DB.prepare("SELECT l.*,p.name_ar,p.color_name FROM inventory_logs l LEFT JOIN products p ON p.id=l.product_id ORDER BY l.created_at DESC LIMIT 100").all();
    return json({ ok: true, products: results || [], logs: logs.results || [] });
  } catch (e) { console.error(e); return json({ ok: false, error: "SERVER_ERROR" }, 500); }
}

export async function onRequestPost({ request, env, data }) {
  try {
    const b = await readBody(request);
    const id = Number(b?.product_id), delta = Number(b?.delta);
    const size = String(b?.size || "").trim().slice(0, 20), note = String(b?.note || "").trim().slice(0, 200);
    if (!Number.isInteger(id) || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10000) return json({ ok: false, error: "BAD_INPUT" }, 400);
    const p = await env.DB.prepare("SELECT id,stock,size_stock FROM products WHERE id=?").bind(id).first();
    if (!p) return json({ ok: false, error: "NOT_FOUND" }, 404);

    let stock = Number(p.stock) || 0;
    const map = parseSizeStock(p.size_stock);
    const hasSizes = Object.keys(map).length > 0;

    if (size) {
      if (!hasSizes) return json({ ok: false, error: "PRODUCT_HAS_NO_SIZES" }, 400);
      if (!SIZE_RE.test(size) || size === "__proto__") return json({ ok: false, error: "BAD_SIZE_NAME" }, 400);
      const cur = hasOwn(map, size) ? (Number(map[size]) || 0) : 0;
      const next = cur + delta;
      if (next < 0) return json({ ok: false, error: "INSUFFICIENT_STOCK" }, 409);
      map[size] = next;
      stock = sumStock(map);
    } else {
      if (hasSizes) return json({ ok: false, error: "SIZE_REQUIRED" }, 400);
      if (stock + delta < 0) return json({ ok: false, error: "INSUFFICIENT_STOCK" }, 409);
      stock += delta;
    }
    const now = Date.now();
    const adminId = data?.admin?.id || "admin";
    await env.DB.batch([
      env.DB.prepare("UPDATE products SET stock=?,size_stock=? WHERE id=?").bind(stock, JSON.stringify(map), id),
      env.DB.prepare("INSERT INTO inventory_logs(product_id,delta,size,note,admin_id,created_at) VALUES(?,?,?,?,?,?)").bind(id, delta, size, note, adminId, now),
      env.DB.prepare("INSERT INTO admin_activity(admin_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?)").bind(adminId, "inventory_adjust", "product", String(id), JSON.stringify({ delta, size, note }), now)
    ]);
    return json({ ok: true, stock, size_stock: map });
  } catch (e) { console.error(e); return json({ ok: false, error: "SERVER_ERROR" }, 500); }
}
