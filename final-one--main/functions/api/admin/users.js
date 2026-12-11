import { json } from "../../../lib/auth.js";

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT u.id, u.is_admin, u.created_at,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
              (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.user_id = u.id AND o.status != 'cancelled') AS total_spent
       FROM users u ORDER BY u.created_at DESC`
    ).all();
    return json({ ok: true, users: results || [] });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
