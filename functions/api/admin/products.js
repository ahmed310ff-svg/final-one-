import { json, readBody } from "../../../lib/auth.js";
import { normalizeVariants, totalStockFromVariants, normalizeSizesMap } from "../../../lib/variants.js";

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

/** Build a single-SKU variants array from flat product fields (new model). */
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
      const sizes = normalizeSizesMap(v.sizes);
      return { name, hex, images, sizes };
    }).filter(v => v.name || body.variants.length === 1);
  }
  return null;
}

function mapProductRow(r) {
  let sizes = [], colors = [], images = [];
  try { sizes = JSON.parse(r.sizes || "[]"); } catch (e) {}
  try { colors = JSON.parse(r.colors || "[]"); } catch (e) {}
  try { images = JSON.parse(r.images || "[]"); } catch (e) {}
  const variants = normalizeVariants(r.variants, colors, sizes, r.stock, images);
  const totalStock = totalStockFromVariants(variants);
  const primary = variants[0] || { name: "", hex: "", images: [], sizes: {} };
  return {
    ...r,
    sizes,
    colors,
    images: images.length ? images : (primary.images || []),
    variants,
    stock: totalStock || Number(r.stock) || 0,
    group_key: r.group_key || "",
    color_name: r.color_name || primary.name || "",
    color_hex: r.color_hex || primary.hex || ""
  };
}

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, name_ar, name_en, category, price, discount, emoji, bg_color, active, stock,
              sizes, colors, image_url, images, description_ar, description_en,
              rating_avg, reviews_count, created_at, variants,
              group_key, color_name, color_hex
       FROM products ORDER BY COALESCE(NULLIF(group_key,''), CAST(id AS TEXT)), id`
    ).all();
    return json({ ok: true, products: (results || []).map(mapProductRow) });
  } catch (e) {
    // Fallback if new columns don't exist yet
    console.error(e);
    try {
      const { results } = await env.DB.prepare(
        `SELECT id, name_ar, name_en, category, price, discount, emoji, bg_color, active, stock,
                sizes, colors, image_url, images, description_ar, description_en,
                rating_avg, reviews_count, created_at, variants
         FROM products ORDER BY id`
      ).all();
      return json({
        ok: true,
        products: (results || []).map(r => mapProductRow({ ...r, group_key: "", color_name: "", color_hex: "" }))
      });
    } catch (e2) {
      console.error(e2);
      return json({ ok: false, error: "SERVER_ERROR" }, 500);
    }
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const name_ar = String(body.name_ar || "").trim().slice(0, 100);
    const name_en = String(body.name_en || "").trim().slice(0, 100);
    const category = String(body.category || "").trim().slice(0, 40);
    const price = parseInt(body.price, 10);
    const discount = Math.max(0, Math.min(90, parseInt(body.discount, 10) || 0));
    const emoji = String(body.emoji || "🛍️").slice(0, 8);
    const bg_color = /^#[0-9a-fA-F]{3,8}$/.test(body.bg_color || "") ? body.bg_color : "#e8e1d8";
    const image_url = safeUrl(body.image_url);
    let imagesList = parseJsonArr(body.images).map(safeUrl).filter(Boolean).slice(0, 10);
    if (!imagesList.length && image_url) imagesList = [image_url];
    const images = JSON.stringify(imagesList);
    const description_ar = String(body.description_ar || "").trim().slice(0, 2000);
    const description_en = String(body.description_en || "").trim().slice(0, 2000);
    let group_key = String(body.group_key || "").trim().slice(0, 80);
    const color_name = String(body.color_name || "").trim().slice(0, 40);
    const color_hex = safeHex(body.color_hex || "");

    if (!name_ar || !name_en || !category) return json({ ok: false, error: "MISSING_FIELDS" }, 400);
    if (!Number.isFinite(price) || price <= 0) return json({ ok: false, error: "BAD_PRICE" }, 400);

    // Prefer single-SKU body; fall back to multi-variant payload
    let variants = parseVariantsInput(body);
    if (!variants || !variants.length) {
      variants = buildSingleVariant({ ...body, color_name, color_hex, images: imagesList, image_url });
    }
    // Force single variant for new SKU model when color_name provided or no multi
    if (body.single_sku || color_name || (variants.length === 1)) {
      if (color_name && variants[0]) variants[0].name = color_name;
      if (color_hex && variants[0]) variants[0].hex = color_hex;
      if (imagesList.length && variants[0] && !(variants[0].images && variants[0].images.length)) {
        variants[0].images = imagesList;
      }
    }

    const totalStock = totalStockFromVariants(variants);
    const colorNames = variants.map(v => v.name).filter(Boolean);
    const allSizes = new Set();
    variants.forEach(v => Object.keys(v.sizes || {}).forEach(s => s && allSizes.add(s)));

    if (!group_key) {
      // Auto group key from english name slug so siblings can share later
      group_key = name_en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || ("g-" + Date.now());
    }

    const primaryColor = color_name || colorNames[0] || "";
    const primaryHex = color_hex || (variants[0] && variants[0].hex) || "";
    const primaryImg = image_url || imagesList[0] || (variants[0] && variants[0].images && variants[0].images[0]) || "";

    try {
      await env.DB.prepare(
        `INSERT INTO products
          (name_ar, name_en, category, price, discount, emoji, bg_color, active, stock, sizes, colors,
           image_url, images, description_ar, description_en, variants, group_key, color_name, color_hex, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        name_ar, name_en, category, price, discount, emoji, bg_color, totalStock,
        JSON.stringify([...allSizes]),
        JSON.stringify(colorNames),
        primaryImg, images, description_ar, description_en,
        JSON.stringify(variants),
        group_key, primaryColor, primaryHex,
        Date.now()
      ).run();
    } catch (colErr) {
      // Columns missing: insert without new fields
      await env.DB.prepare(
        `INSERT INTO products
          (name_ar, name_en, category, price, discount, emoji, bg_color, active, stock, sizes, colors,
           image_url, images, description_ar, description_en, variants, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        name_ar, name_en, category, price, discount, emoji, bg_color, totalStock,
        JSON.stringify([...allSizes]),
        JSON.stringify(colorNames),
        primaryImg, images, description_ar, description_en,
        JSON.stringify(variants),
        Date.now()
      ).run();
    }

    return json({ ok: true, group_key });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
