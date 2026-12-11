import { json, readBody } from "../../../../lib/auth.js";

export async function onRequestPost({ params, request, env, data }) {
  try {
    const id = String(params.id);
    const body = await readBody(request);
    if (!body || (body.is_admin !== 0 && body.is_admin !== 1)) {
      return json({ ok: false, error: "BAD_REQUEST" }, 400);
    }
    if (data.admin.id === id && body.is_admin === 0) {
      return json({ ok: false, error: "CANNOT_DEMOTE_SELF" }, 400);
    }
    await env.DB.prepare("UPDATE users SET is_admin = ? WHERE id = ?").bind(body.is_admin, id).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestDelete({ params, env, data }) {
  try {
    const id = String(params.id);
    if (data.admin.id === id) return json({ ok: false, error: "CANNOT_DELETE_SELF" }, 400);
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
