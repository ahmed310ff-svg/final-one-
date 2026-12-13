import { json, readBody } from "../../../lib/auth.js";
import { logAdmin } from "../../../lib/admin-audit.js";

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      "SELECT id, pattern, note, active, created_at FROM banned_patterns ORDER BY id"
    ).all();
    return json({ ok: true, patterns: results || [] });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPost({ request, env, data }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const pattern = String(body.pattern || "").trim().slice(0, 100);
    const note = String(body.note || "").trim().slice(0, 200);
    if (!pattern) return json({ ok: false, error: "MISSING_PATTERN" }, 400);

    await env.DB.prepare(
      "INSERT INTO banned_patterns (pattern, note, active, created_at) VALUES (?, ?, 1, ?) ON CONFLICT(pattern) DO UPDATE SET note = excluded.note, active = 1"
    ).bind(pattern, note, Date.now()).run();

    await logAdmin(env,data,"banned_pattern_upsert","moderation",pattern,{note});
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestPut({ request, env, data }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const id = parseInt(body.id, 10);
    if (!id) return json({ ok: false, error: "BAD_INPUT" }, 400);

    if (typeof body.active !== "undefined") {
      await env.DB.prepare("UPDATE banned_patterns SET active = ? WHERE id = ?")
        .bind(body.active ? 1 : 0, id).run();
    }
    if (body.pattern) {
      await env.DB.prepare("UPDATE banned_patterns SET pattern = ?, note = ? WHERE id = ?")
        .bind(String(body.pattern).trim().slice(0, 100), String(body.note || "").slice(0, 200), id).run();
    }
    await logAdmin(env,data,"banned_pattern_update","moderation",id,{active:body.active,pattern:body.pattern});
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}

export async function onRequestDelete({ request, env, data }) {
  try {
    const body = await readBody(request);
    const id = parseInt(body && body.id, 10);
    if (!id) return json({ ok: false, error: "BAD_INPUT" }, 400);
    await env.DB.prepare("DELETE FROM banned_patterns WHERE id = ?").bind(id).run();
    await logAdmin(env,data,"banned_pattern_delete","moderation",id);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
