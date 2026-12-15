import { json, readBody, suggestId, suggestPassword, serverError, countAttempts, addAttempt, purgeOldAttempts } from "../../lib/auth.js";

// يقترح ID (9 أرقام) + كلمة مرور قوية معًا عند التسجيل. القيم تُعرض مرة واحدة على المستخدم؛
// لا يُخزَّن شيء — يُنشأ الحساب فعليًا فقط عند تأكيد المستخدم (تمام/OK) عبر /api/register.
export async function onRequestPost({ request, env }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    await purgeOldAttempts(env);
    const key = "suggest:" + ip;
    if (await countAttempts(env, key) >= 20) return json({ ok: false, error: "RATE_LIMIT" }, 429);
    await addAttempt(env, key);

    let id = "";
    for (let tries = 0; tries < 5; tries++) {
      const candidate = suggestId();
      const taken = await env.DB.prepare("SELECT 1 FROM users WHERE id = ?").bind(candidate).first();
      if (!taken) { id = candidate; break; }
    }
    if (!id) return json({ ok: false, error: "SUGGEST_FAILED" }, 503);
    return json({ ok: true, id, password: suggestPassword() });
  } catch (e) {
    return serverError(e, "suggest_login");
  }
}
