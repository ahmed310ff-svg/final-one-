import { json, requireAdmin } from "../../../lib/auth.js";

// بوابة حماية لكل اللي جوه /api/admin/* - لازم يبقى أدمن
export async function onRequest({ request, env, next, data }) {
  try {
    const admin = await requireAdmin(env, request);
    if (!admin) return json({ ok: false, error: "FORBIDDEN" }, 403);
    data.admin = admin;
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
  return next();
}
