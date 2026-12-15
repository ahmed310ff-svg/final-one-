import { json, readBody, normalizeDigits, validId, verifyPassword, storedIterations, PASSWORD_ITERATIONS, randomHex, hashPassword,
  createSession, countAttempts, addAttempt, clearAttempts, purgeOldAttempts, verifyTurnstile, serverError } from "../../lib/auth.js";

const MAX_FAILS = 5;
const DUMMY_SALT = "00112233445566778899aabbccddeeff";

export async function onRequestPost({ request, env }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const id = normalizeDigits(body.id);
    const password = typeof body.password === "string" ? body.password.slice(0, 100) : "";
    if (!validId(id) || !password) return json({ ok: false, error: "BAD_CREDENTIALS" }, 401);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (!(await verifyTurnstile(env, body.turnstile_token, ip))) return json({ok:false,error:"CHALLENGE_REQUIRED"},400);
    await purgeOldAttempts(env);
    // حد صارم لكل (رقم + IP)، وحد واسع للـ IP فقط لتقليل تأثير شبكات المحمول المشتركة؛ لا يوجد قفل عالمي للحساب.
    const idKey = "id:" + id + "|" + ip;
    const ipKey = "ip:" + ip;
    if (await countAttempts(env, idKey) >= MAX_FAILS || await countAttempts(env, ipKey) >= 100) {
      return json({ ok: false, error: "RATE_LIMIT" }, 429);
    }

    const user = await env.DB.prepare("SELECT id, pass_hash, salt, password_iterations, disabled,is_admin FROM users WHERE id = ?").bind(id).first();
    // لا قفل عالمي على الحساب (حتى الأدمن): الحد لكل (رقم + IP) فقط، منعًا لحبس مالك الحساب من عناوين مختلفة.
    await addAttempt(env,idKey); await addAttempt(env,ipKey);
    const okPass = user
      ? await verifyPassword(password, user.salt, user.pass_hash, user.password_iterations)
      : await verifyPassword(password, DUMMY_SALT, "0".repeat(64), PASSWORD_ITERATIONS);
    if (!user || user.disabled || !okPass) {
      return json({ ok: false, error: "BAD_CREDENTIALS" }, 401);
    }

    // ترقية شفافة للهاشات القديمة الأضعف بعد نجاح التحقق.
    if (storedIterations(user.password_iterations) < PASSWORD_ITERATIONS) {
      try {
        const salt = randomHex(16);
        const upgraded = await hashPassword(password, salt, PASSWORD_ITERATIONS);
        await env.DB.prepare("UPDATE users SET pass_hash=?, salt=?, password_iterations=? WHERE id=?")
          .bind(upgraded, salt, PASSWORD_ITERATIONS, user.id).run();
      } catch (e) { console.error("password upgrade failed", e); }
    }

    await clearAttempts(env, idKey);
    await clearAttempts(env, ipKey);
    const cookie = await createSession(env, user.id);
    return json({ ok: true, id: user.id }, 200, { "Set-Cookie": cookie });
  } catch (e) {
    return serverError(e,"login");
  }
}
