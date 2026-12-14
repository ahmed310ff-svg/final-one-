import { json, readBody, normalizeDigits, validId, hashPassword, safeEqual,
  createSession, countAttempts, addAttempt, clearAttempts, purgeOldAttempts, PASSWORD_ITERATIONS } from "../../lib/auth.js";

const MAX_FAILS = 5;
const DUMMY_SALT = "00112233445566778899aabbccddeeff";

export async function onRequestPost({ request, env }) {
  try {
    const body = await readBody(request);
    if (!body) return json({ ok: false, error: "BAD_REQUEST" }, 400);

    const id = normalizeDigits(body.id);
    const password = typeof body.password === "string" ? body.password.slice(0, 100) : "";
    if (!validId(id) || !password) return json({ ok: false, error: "BAD_CREDENTIALS" }, 401);

    await purgeOldAttempts(env);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    // حدود لكل (رقم + IP) ولكل IP، ولا يوجد قفل عالمي للحساب حتى لا يستطيع مهاجم تعطيله من عناوين متعددة.
    const idKey = "id:" + id + "|" + ip;
    const ipKey = "ip:" + ip;
    // Record each request before checking the threshold / running the expensive PBKDF2.
    await addAttempt(env, idKey);
    await addAttempt(env, ipKey);
    if (await countAttempts(env, idKey) > MAX_FAILS || await countAttempts(env, ipKey) > MAX_FAILS * 4) {
      return json({ ok: false, error: "RATE_LIMIT" }, 429);
    }

    const user = await env.DB.prepare("SELECT id, pass_hash, salt, password_iterations, disabled FROM users WHERE id = ?").bind(id).first();
    const storedIterations = Number(user?.password_iterations);
    const verifyIterations = Number.isInteger(storedIterations) && storedIterations >= 100000 && storedIterations <= 1000000
      ? storedIterations : 100000;
    const hash = await hashPassword(password, user ? user.salt : DUMMY_SALT, verifyIterations);
    if (!user || user.disabled || !safeEqual(hash, user.pass_hash)) {
      return json({ ok: false, error: "BAD_CREDENTIALS" }, 401);
    }

    if (verifyIterations < PASSWORD_ITERATIONS) {
      const upgradedHash = await hashPassword(password, user.salt, PASSWORD_ITERATIONS);
      await env.DB.prepare("UPDATE users SET pass_hash=?, password_iterations=? WHERE id=? AND password_iterations=?")
        .bind(upgradedHash, PASSWORD_ITERATIONS, user.id, verifyIterations).run();
    }

    await clearAttempts(env, idKey);
    await clearAttempts(env, ipKey);
    const cookie = await createSession(env, user.id);
    return json({ ok: true, id: user.id }, 200, { "Set-Cookie": cookie });
  } catch (e) {
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
