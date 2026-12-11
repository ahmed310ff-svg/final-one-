import { json, readBody } from "../../../../lib/auth.js";
import { normalizeVariants, totalStockFromVariants, normalizeSizesMap } from "../../../../lib/variants.js";

function parseJsonArr(v) {
  if (Array.isArray(v)) return v.map(x => String(x).trim()).filter(Boolean).slice(0, 30);
  if (typeof v === "string") {
    try {
      const a = JSON.parse(v);
      if (Array.isArray(a)) return a.map(x => String(x).trim()).filter(Boolean).slice(0, 30);
    } catch (e) {}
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

function safeHex(h) {
  return typeof h === "string" && /^#[0-9a-fA-F]{3,8}$/.test(h) ? h : "";
}

function buildSingleVariant(body) {
  const colorName = String(body.color_name || body.color || "").trim().slice(0, 40);
  const hex = safeHex(body.color_hex || body.hex || "");
  let images = [];
  if (Array.isArray(body.images)) images = body.images.map(safeUrl).filter(Boolean).slice(0, 12);
  else images = parseJsonArr(body.images).map(safeUrl).filter(Boolean).slice(0, 12);
  if (!images.length && body.image_url) {
    const u = safeUrl(body.image_url);
    if (u) images = [u];
  }

  let sizes = {};
  if (body.sizes && typeof body.sizes === "object" && !Array.isArray(body.sizes)) {
    sizes = normalizeSizesMap(body.sizes);
  } else if (typeof body.sizes === "string" && body.sizes.trim().startsWith("{")) {
    try { sizes = normalizeSizesMap(JSON.parse(body.sizes)); } catch (e) {}
  } else if (Array.isArray(body.size_stocks)) {
    for (const row of body.size_stocks) {
      const name = String(row.size || row.name || "").trim();
      if (!name) continue;
      sizes[name] = Math.max(0, parseInt(row.stock, 10) || 0);
    }
  } else {
    const sizeNames = parseJsonArr(body.sizes);
    const stock = Math.max(0, parseInt(body.stock, 10) || 0);
    if (sizeNames.length) {
      const each = Math.floor(stock / sizeNames.length);
      let rem = stock - each * sizeNames.length;
      sizeNames.forEach((s, i) => {
        sizes[s] = each + (i < rem ? 1 : 0);
      });
    } else {
      sizes[""] = stock;
    }
  }

  return [{ name: colorName, hex, images, sizes }];
}

function parseVariantsInput(body) {
  if (Array.isArray(body.variants) && body.variants.length) {
    return body.variants.map((v) => {
      const name = String(v.name || v.color || "").trim().slice(0, 40);
      const hex = safeHex(v.hex);
      let images = [];
      if (Array.isArray(v.images)) images = v.images.map(safeUrl).filter(Boolean).slice(0, 12);
      else if (typeof v.images === "string") images = parseJsonArr(v.images).map(safeUrl).filter(Boolean).slice(0, 12);
      return { name, hex, images, sizes: normalizeSizesMap(v.sizes) };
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
    let imagesList = parseJsonArr(body.images).map(safeUrl).filter(Boolean).slice(0, 10);
    if (!imagesList.length && image_url) imagesList = [image_url];
    const images = JSON.stringify(imagesList);
    const description_ar = String(body.description_ar || "").trim().slice(0, 2000);
    const description_en = String(body.description_en || "").trim().slice(0, 2000);
    const group_key = String(body.group_key || "").trim().slice(0, 80);
    const color_name = String(body.color_name || "").trim().slice(0, 40);
    const color_hex = safeHex(body.color_hex || "");

    if (!name_ar || !name_en || !category) return json({ ok: false, error: "MISSING_FIELDS" }, 400);
    if (!Number.isFinite(price) || price <= 0) return json({ ok: false, error: "BAD_PRICE" }, 400);

    let variants = parseVariantsInput(body);
    if (!variants || !variants.length) {
      variants = buildSingleVariant({ ...body, color_name, color_hex, images: imagesList, image_url });
    }
    if (body.single_sku !== false) {
      // New model: one product row = one color SKU
      if (variants.length > 1 && color_name) {
        variants = [variants.find(v => v.name === color_name) || variants[0]];
      }
      if (color_name && variants[0]) variants[0].name = color_name;
      if (color_hex && variants[0]) variants[0].hex = color_hex;
      if (imagesList.length && variants[0]) variants[0].images = imagesList;
    }

    const totalStock = totalStockFromVariants(variants);
    const colorNames = variants.map(v => v.name).filter(Boolean);
    const allSizes = new Set();
    variants.forEach(v => Object.keys(v.sizes || {}).forEach(s => s && allSizes.add(s)));

    const primaryColor = color_name || colorNames[0] || "";
    const primaryHex = color_hex || (variants[0] && variants[0].hex) || "";
    const primaryImg = image_url || imagesList[0] || (variants[0] && variants[0].images && variants[0].images[0]) || "";

    try {
      const r = await env.DB.prepare(
        `UPDATE products SET name_ar=?, name_en=?, category=?, price=?, discount=?, emoji=?, bg_color=?,
          active=?, stock=?, sizes=?, colors=?, image_url=?, images=?, description_ar=?, description_en=?,
          variants=?, group_key=?, color_name=?, color_hex=?
         WHERE id=?`
      ).bind(
        name_ar, name_en, category, price, discount, emoji, bg_color,
        active, totalStock,
        JSON.stringify([...allSizes]),
        JSON.stringify(colorNames),
        primaryImg, images, description_ar, description_en,
        JSON.stringify(variants),
        group_key, primaryColor, primaryHex,
        id
      ).run();
      if (!r.meta.changes) return json({ ok: false, error: "NOT_FOUND" }, 404);
    } catch (colErr) {
      const r = await env.DB.prepare(
        `UPDATE products SET name_ar=?, name_en=?, category=?, price=?, discount=?, emoji=?, bg_color=?,
          active=?, stock=?, sizes=?, colors=?, image_url=?, images=?, description_ar=?, description_en=?, variants=?
         WHERE id=?`
      ).bind(
        name_ar, name_en, category, price, discount, emoji, bg_color,
        active, totalStock,
        JSON.stringify([...allSizes]),
        JSON.stringify(colorNames),
        primaryImg, images, description_ar, description_en,
        JSON.stringify(variants),
        id
      ).run();
      if (!r.meta.changes) return json({ ok: false, error: "NOT_FOUND" }, 404);
    }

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
