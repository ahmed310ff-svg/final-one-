import { json } from "../../lib/auth.js";

// قائمة المنتجات المتاحة (عام، بدون تسجيل دخول)
// بيرجع المقاسات والألوان والمخزون
export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, name_ar AS ar, name_en AS en, category AS c, price AS p, discount AS d,
              emoji AS e, bg_color AS bg, stock, sizes, colors
       FROM products WHERE active = 1 AND stock > 0 ORDER BY id`
    ).all();
    const products = (results || []).map(r => {
      let sizes = [], colors = [];
      try { sizes = JSON.parse(r.sizes || "[]"); } catch(e) {}
      try { colors = JSON.parse(r.colors || "[]"); } catch(e) {}
      return {
        id: r.id, ar: r.ar, en: r.en, c: r.c, p: r.p, d: r.d,
        e: r.e, bg: r.bg, stock: r.stock, sizes, colors
      };
    });
    return json({ ok: true, products });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
