import { json, readBody } from "../../../../lib/auth.js";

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

const FIELD_MAP = {
  name_ar: v => String(v).trim().slice(0, 100),
  name_en: v => String(v).trim().slice(0, 100),
  category: v => String(v).trim().slice(0, 40),
  price: v => parseInt(v, 10),
  discount: v => Math.max(0, Math.min(90, parseInt(v, 10) || 0)),
  emoji: v => String(v).slice(0, 8),
  bg_color: v => (/^#[0-9a-fA-F]{3,8}$/.test(v) ? v : "#e8e1d8"),
  active: v => (v ? 1 : 0),
  stock: v => Math.max(0, parseInt(v, 10) || 0),
  sizes: v => JSON.stringify(parseJsonArr(v)),
  colors: v => JSON.stringify(parseJsonArr(v))
};

export async function onRequestPost({ params, request, env }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const fields = [];
    const binds = [];
    for (const key of Object.keys(FIELD_MAP)) {
      if (body[key] !== undefined) {
        fields.push(key + " = ?");
        binds.push(FIELD_MAP[key](body[key]));
      }
    }
    if (!fields.length) return json({ ok: false, error: "NOTHING_TO_UPDATE" }, 400);
    binds.push(id);
    await env.DB.prepare("UPDATE products SET " + fields.join(", ") + " WHERE id = ?").bind(...binds).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestDelete({ params, env }) {
  try {
    const id = parseInt(params.id, 10);
    if (!id) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    await env.DB.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
