const enc = new TextEncoder();
// WebCrypto على Cloudflare Workers يحد PBKDF2 إلى 100000 تكرار؛ عوّض ذلك بكلمات مرور أطول وrate limiting.
export const MAX_WORKERS_ITERATIONS = 100000;
export const PASSWORD_ITERATIONS = 100000;
const LEGACY_ITERATIONS = 100000;
const SESSION_SEC = 60 * 60 * 24 * 7;
export const WINDOW_MS = 10 * 60 * 1000;

const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const fromHex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));

export const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });

export function normalizeDigits(s) {
  return String(s || "")
    .replace(/[٠-٩۰-۹]/g, d => {
      const ar = "٠١٢٣٤٥٦٧٨٩".indexOf(d);
      if (ar !== -1) return String(ar);
      const fa = "۰۱۲۳۴۵۶۷۸۹".indexOf(d);
      return fa !== -1 ? String(fa) : d;
    })
    .trim();
}

// يقبل: رقم موبايل مصري (11 رقم) أو ID مكون من 8 أرقام
const LOGIN_ID_RE = /^(?:01[0125]\d{8}|\d{8})$/;
export const validId = id => LOGIN_ID_RE.test(normalizeDigits(id));
export const validPhoneId = id => LOGIN_ID_RE.test(normalizeDigits(id));
const COMMON_PASSWORDS = new Set(["password1234", "qwerty123456", "123456789012", "admin1234567", "password123"]);
export const validPass = p => typeof p === "string" && p.length >= 12 && p.length <= 100 && !COMMON_PASSWORDS.has(p.toLowerCase());
export const validAdminPass = p => typeof p === "string" && p.length >= 14 && p.length <= 100 && !COMMON_PASSWORDS.has(p.toLowerCase());
export const serverError = (e, tag) => { console.error(tag, e?.stack || e); return json({ ok:false, error:"SERVER_ERROR" }, 500); };
export async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true; // فعّله بإضافة السر وTURNSTILE_SITE_KEY للواجهة
  if (!token) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {method:"POST", body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:String(token),remoteip:ip}) , signal:AbortSignal.timeout(5000)});
    return (await r.json()).success === true;
  } catch { return false; }
}

export const randomHex = n => toHex(crypto.getRandomValues(new Uint8Array(n)));
export const sha256Hex = async s => toHex(await crypto.subtle.digest("SHA-256", enc.encode(s)));

export async function hashPassword(password, saltHex, iterations = PASSWORD_ITERATIONS) {
  const rounds = Number.isInteger(iterations) ? Math.max(LEGACY_ITERATIONS, Math.min(MAX_WORKERS_ITERATIONS, iterations)) : PASSWORD_ITERATIONS;
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: rounds }, key, 256);
  return toHex(bits);
}

export function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function readBody(request, maxLength = 8000) {
  const ct = request.headers.get("Content-Type") || "";
  if (!ct.toLowerCase().includes("application/json") || !Number.isSafeInteger(maxLength) || maxLength < 1) return null;
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxLength)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxLength) {
        try { await reader.cancel(); } catch (_) {}
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (_) {
    try { await reader.cancel(); } catch (_) {}
    return null;
  }
}

export function getCookie(request, name) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? m[1] : null;
}

export const sessionCookie = (token, maxAge = SESSION_SEC) =>
  `__Host-session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

export async function createSession(env, userId) {
  const token = randomHex(32);
  const now = Date.now();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now).run();
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256Hex(token), userId, now + SESSION_SEC * 1000).run();
  return sessionCookie(token);
}

export async function getUser(env, request) {
  const token = getCookie(request, "__Host-session");
  if (!token) return null;
  return await env.DB.prepare(
    "SELECT u.id AS id, u.is_admin AS is_admin FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0"
  ).bind(await sha256Hex(token), Date.now()).first();
}

export async function requireAdmin(env, request) {
  const u = await getUser(env, request);
  if (!u || !u.is_admin) return null;
  return u;
}

export async function countAttempts(env, key) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM attempts WHERE key = ? AND ts > ?")
    .bind(key, Date.now() - WINDOW_MS).first();
  return r ? r.n : 0;
}
export async function addAttempt(env, key) {
  await env.DB.prepare("INSERT INTO attempts (key, ts) VALUES (?, ?)").bind(key, Date.now()).run();
}
export async function clearAttempts(env, key) {
  await env.DB.prepare("DELETE FROM attempts WHERE key = ?").bind(key).run();
}
let lastAttemptPurgeMinute = -1;
export async function purgeOldAttempts(env) {
  // لا ننفذ DELETE على كل طلب: تنظيف واحد تقريباً كل 10 دقائق لكل isolate.
  const minute = Math.floor(Date.now() / (10 * 60 * 1000));
  if (minute === lastAttemptPurgeMinute) return;
  lastAttemptPurgeMinute = minute;
  try { await env.DB.prepare("DELETE FROM attempts WHERE ts < ?").bind(Date.now() - WINDOW_MS * 6).run(); }
  catch (e) { lastAttemptPurgeMinute = -1; throw e; }
}

export const GOVERNORATES = {
  "القاهرة": 40,
  "الجيزة": 40,
  "الإسكندرية": 45,
  "القليوبية": 45,
  "البحيرة": 50,
  "المنوفية": 50,
  "الغربية": 50,
  "الدقهلية": 50,
  "كفر الشيخ": 55,
  "دمياط": 55,
  "بورسعيد": 55,
  "الإسماعيلية": 55,
  "السويس": 55,
  "الشرقية": 50,
  "الفيوم": 55,
  "بني سويف": 60,
  "المنيا": 65,
  "أسيوط": 70,
  "سوهاج": 75,
  "قنا": 80,
  "الأقصر": 80,
  "أسوان": 85,
  "البحر الأحمر": 90,
  "شمال سيناء": 90,
  "جنوب سيناء": 95,
  "مطروح": 85,
  "الوادي الجديد": 100
};

export const FREE_SHIPPING_OVER = 1000;

// فحص آمن لاسم المحافظة: "in" كان يقبل toString/constructor ويتخطى رسوم الشحن
export const hasGov = g => typeof g === "string" && Object.prototype.hasOwnProperty.call(GOVERNORATES, g);
