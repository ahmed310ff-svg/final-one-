import { json, readBody, normalizeDigits, validId, hashPassword, safeEqual,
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
    const acctKey = user?.is_admin ? "admin-acct:"+id : null;
    if (acctKey && await countAttempts(env,acctKey) >= 10) return json({ok:false,error:"RATE_LIMIT"},429);
    await addAttempt(env,idKey); await addAttempt(env,ipKey); if(acctKey) await addAttempt(env,acctKey);
    const storedIterations = Number(user?.password_iterations);
    const verifyIterations = Number.isInteger(storedIterations) && storedIterations >= 100000 && storedIterations <= 100000
      ? storedIterations : 100000;
    const hash = await hashPassword(password, user ? user.salt : DUMMY_SALT, verifyIterations);
    if (!user || user.disabled || !safeEqual(hash, user.pass_hash)) {
      return json({ ok: false, error: "BAD_CREDENTIALS" }, 401);
    }



    await clearAttempts(env, idKey);
    await clearAttempts(env, ipKey);
    if(acctKey) await clearAttempts(env,acctKey);
    const cookie = await createSession(env, user.id);
    return json({ ok: true, id: user.id }, 200, { "Set-Cookie": cookie });
  } catch (e) {
    return serverError(e,"login");
  }
}
