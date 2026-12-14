import { json } from "../../lib/auth.js";
import { groupForStore, PRODUCT_COLUMNS } from "../../lib/products.js";

// المتجر: كل مجموعة ألوان تظهر كمنتج واحد، وكل لون بداخلها له سعره ومقاساته ومخزونه وصوره.
export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT ${PRODUCT_COLUMNS} FROM products WHERE active = 1 ORDER BY sort_order, id`
    ).all();
    return json({ ok: true, products: groupForStore(results || []) },200,{"Cache-Control":"public, max-age=30, s-maxage=60, stale-while-revalidate=300"});
  } catch (e) {
    console.error("GET /api/products failed:", e);
    return json({ ok: false, error: "PRODUCTS_LOAD_FAILED" }, 500);
  }
}
