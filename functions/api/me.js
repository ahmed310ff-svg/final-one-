import { json, getUser } from "../../lib/auth.js";

export async function onRequestGet({ request, env }) {
  try {
    const u = await getUser(env, request);
    if (!u) return json({ ok: false }, 401);
    return json({ ok: true, id: u.id, is_admin: !!u.is_admin });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
