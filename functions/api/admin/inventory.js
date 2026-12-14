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

    const map = parseSizeStock(p.size_stock);
    const hasSizes = Object.keys(map).length > 0;
    if (size) {
      if (!hasSizes) return json({ ok: false, error: "PRODUCT_HAS_NO_SIZES" }, 400);
      if (!SIZE_RE.test(size) || size === "__proto__") return json({ ok: false, error: "BAD_SIZE_NAME" }, 400);
    } else if (hasSizes) {
      return json({ ok: false, error: "SIZE_REQUIRED" }, 400);
    }

    // Apply the change arithmetically in SQL. The earlier read is for validation only;
    // it must not be used to overwrite a newer stock value during concurrent requests.
    const now = Date.now();
    const adminId = data?.admin?.id || "admin";
    let update;
    if (size) {
      const path = `$."${size}"`;
      update = env.DB.prepare(`
        UPDATE products
        SET stock = stock + ?,
            size_stock = json_set(size_stock, ?, CAST(COALESCE(json_extract(size_stock, ?), 0) AS INTEGER) + ?)
        WHERE id = ? AND stock + ? >= 0
          AND CASE WHEN json_valid(size_stock) THEN json_type(size_stock) ELSE NULL END = 'object'
          AND CASE WHEN json_valid(size_stock)
                   THEN CAST(COALESCE(json_extract(size_stock, ?), 0) AS INTEGER) + ?
                   ELSE -1 END >= 0
      `).bind(delta, path, path, delta, id, delta, path, delta);
    } else {
      // Keep the no-size classification stable if an administrator edits the product at the same time.
      update = env.DB.prepare(
        "UPDATE products SET stock = stock + ? WHERE id = ? AND stock + ? >= 0 AND size_stock = ?"
      ).bind(delta, id, delta, p.size_stock);
    }

    // D1 batch is transactional. changes() gates both audit records so a rejected
    // concurrent/insufficient-stock update cannot produce a false inventory log.
    const results = await env.DB.batch([
      update,
      env.DB.prepare(`INSERT INTO inventory_logs(product_id,delta,size,note,admin_id,created_at)
        SELECT ?,?,?,?,?,? WHERE changes() = 1`).bind(id, delta, size, note, adminId, now),
      env.DB.prepare(`INSERT INTO admin_activity(admin_id,action,entity_type,entity_id,details,created_at)
        SELECT ?,?,?,?,?,? WHERE changes() = 1`).bind(adminId, "inventory_adjust", "product", String(id), JSON.stringify({ delta, size, note }), now)
    ]);
    if (!results?.[0]?.meta || results[0].meta.changes !== 1) {
      return json({ ok: false, error: "INSUFFICIENT_STOCK_OR_CONFLICT" }, 409);
    }
    const latest = await env.DB.prepare("SELECT stock,size_stock FROM products WHERE id=?").bind(id).first();
    return json({ ok: true, stock: Number(latest?.stock) || 0, size_stock: parseSizeStock(latest?.size_stock) });
  } catch (e) { console.error(e); return json({ ok: false, error: "SERVER_ERROR" }, 500); }
}
