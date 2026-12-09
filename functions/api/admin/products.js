import { json, readBody } from "../../../lib/auth.js";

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

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      "SELECT id, name_ar, name_en, category, price, discount, emoji, bg_color, active, stock, sizes, colors, created_at FROM products ORDER BY id"
    ).all();
    const products = (results || []).map(r => {
      let sizes = [], colors = [];
      try { sizes = JSON.parse(r.sizes || "[]"); } catch(e) {}
      try { colors = JSON.parse(r.colors || "[]"); } catch(e) {}
      return { ...r, sizes, colors };
    });
    return json({ ok: true, products });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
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
    const stock = Math.max(0, parseInt(body.stock, 10) || 0);
    const sizes = JSON.stringify(parseJsonArr(body.sizes));
    const colors = JSON.stringify(parseJsonArr(body.colors));

    if (!name_ar || !name_en || !category) return json({ ok: false, error: "MISSING_FIELDS" }, 400);
    if (!Number.isFinite(price) || price <= 0) return json({ ok: false, error: "BAD_PRICE" }, 400);

    const ins = await env.DB.prepare(
      `INSERT INTO products (name_ar, name_en, category, price, discount, emoji, bg_color, active, stock, sizes, colors, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
    ).bind(name_ar, name_en, category, price, discount, emoji, bg_color, stock, sizes, colors, Date.now()).run();

    return json({ ok: true, id: ins.meta.last_row_id });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
