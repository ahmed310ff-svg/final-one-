import { json, readBody } from "../../../../lib/auth.js";
import { normalizeVariants, totalStockFromVariants } from "../../../../lib/variants.js";

function parseJsonArr(v) {
  if (Array.isArray(v)) return v.map(x => String(x).trim()).filter(Boolean).slice(0, 30);
  if (typeof v === "string") {
    try {
      const a = JSON.parse(v);
      if (Array.isArray(a)) return a.map(x => String(x).trim()).filter(Boolean).slice(0, 30);
    } catch(e) {}
    return v.split(/[,\n]/).map(x => x.trim()).filter(Boolean).slice(0, 30);
  }
  return [];
}

function safeUrl(u) {
  if (!u || typeof u !== "string") return "";
  const s = u.trim().slice(0, 500);
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  return "";
}

function parseVariantsInput(body) {
  if (Array.isArray(body.variants)) {
    return body.variants.map((v, idx) => {
      const name = String(v.name || v.color || "").trim().slice(0, 40);
      const hex = typeof v.hex === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v.hex) ? v.hex : "";
      let images = [];
      if (Array.isArray(v.images)) images = v.images.map(safeUrl).filter(Boolean).slice(0, 12);
      else if (typeof v.images === "string") images = parseJsonArr(v.images).map(safeUrl).filter(Boolean).slice(0, 12);

      let sizes = {};
      if (v.sizes && typeof v.sizes === "object" && !Array.isArray(v.sizes)) {
        for (const [k, val] of Object.entries(v.sizes)) {
          const sk = String(k).trim();
          // Empty key represents stock for a color that has no size options.
          sizes[sk] = Math.max(0, parseInt(val, 10) || 0);
        }
      } else if (Array.isArray(v.sizes)) {
        for (const s of v.sizes) {
          if (typeof s === "string") sizes[s.trim()] = 0;
          else if (s && s.size) sizes[String(s.size).trim()] = Math.max(0, parseInt(s.stock, 10) || 0);
        }
      }
      return { name, hex, images, sizes };
    }).filter(v => v.name || body.variants.length === 1);
  }
  return null;
}

export async function onRequestPut({ request, env, params }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "NOT_FOUND" }, 404);

    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    // Allow the dashboard to toggle visibility without resending the full product.
    if (Object.keys(body).length === 1 && Object.prototype.hasOwnProperty.call(body, "active")) {
      const activeOnly = body.active === 0 || body.active === false ? 0 : 1;
      const changed = await env.DB.prepare("UPDATE products SET active = ? WHERE id = ?").bind(activeOnly, id).run();
      if (!changed.meta.changes) return json({ ok: false, error: "NOT_FOUND" }, 404);
      return json({ ok: true });
    }

    const name_ar = String(body.name_ar || "").trim().slice(0, 100);
    const name_en = String(body.name_en || "").trim().slice(0, 100);
    const category = String(body.category || "").trim().slice(0, 40);
    const price = parseInt(body.price, 10);
    const discount = Math.max(0, Math.min(90, parseInt(body.discount, 10) || 0));
    const emoji = String(body.emoji || "🛍️").slice(0, 8);
    const bg_color = /^#[0-9a-fA-F]{3,8}$/.test(body.bg_color || "") ? body.bg_color : "#e8e1d8";
    const active = body.active === 0 || body.active === false ? 0 : 1;
    const image_url = safeUrl(body.image_url);
    const images = JSON.stringify(parseJsonArr(body.images).map(safeUrl).filter(Boolean).slice(0, 10));
    const description_ar = String(body.description_ar || "").trim().slice(0, 2000);
    const description_en = String(body.description_en || "").trim().slice(0, 2000);

    if (!name_ar || !name_en || !category) return json({ ok: false, error: "MISSING_FIELDS" }, 400);
    if (!Number.isFinite(price) || price <= 0) return json({ ok: false, error: "BAD_PRICE" }, 400);

    let variants = parseVariantsInput(body);
    if (!variants || !variants.length) {
      const sizes = parseJsonArr(body.sizes);
      const colors = parseJsonArr(body.colors);
      const stock = Math.max(0, parseInt(body.stock, 10) || 0);
      variants = normalizeVariants("[]", colors, sizes, stock, parseJsonArr(body.images));
    }
    const totalStock = totalStockFromVariants(variants);
    const colorNames = variants.map(v => v.name).filter(Boolean);
    const allSizes = new Set();
    variants.forEach(v => Object.keys(v.sizes || {}).forEach(s => s && allSizes.add(s)));

    const r = await env.DB.prepare(
      `UPDATE products SET name_ar=?, name_en=?, category=?, price=?, discount=?, emoji=?, bg_color=?,
        active=?, stock=?, sizes=?, colors=?, image_url=?, images=?, description_ar=?, description_en=?, variants=?
       WHERE id=?`
    ).bind(
      name_ar, name_en, category, price, discount, emoji, bg_color,
      active, totalStock,
      JSON.stringify([...allSizes]),
      JSON.stringify(colorNames),
      image_url, images, description_ar, description_en,
      JSON.stringify(variants),
      id
    ).run();

    if (!r.meta.changes) return json({ ok: false, error: "NOT_FOUND" }, 404);
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost(context) {
  return onRequestPut(context);
}

export async function onRequestDelete({ env, params }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "NOT_FOUND" }, 404);
    await env.DB.prepare("UPDATE products SET active = 0 WHERE id = ?").bind(id).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
