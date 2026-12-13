import { json } from "../../../lib/auth.js";

const MAX_SIZE = 2 * 1024 * 1024; // 2MB
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function detectImageType(b) {
  const ascii = (from, len) => String.fromCharCode(...b.slice(from, from + len));
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "image/gif";
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  return null;
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.IMAGES) {
      return json({ ok: false, error: "R2_NOT_CONFIGURED", message: "أضف R2 binding باسم IMAGES في Cloudflare Pages" }, 503);
    }

    const ct = request.headers.get("Content-Type") || "";
    if (!ct.includes("multipart/form-data")) {
      return json({ ok: false, error: "BAD_REQUEST" }, 400);
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") {
      return json({ ok: false, error: "NO_FILE" }, 400);
    }

    if (file.size > MAX_SIZE) return json({ ok: false, error: "TOO_LARGE" }, 400);
    if (!ALLOWED.has(file.type)) return json({ ok: false, error: "BAD_TYPE" }, 400);

    // لا نثق في نوع الملف المُرسل: نتحقق من بصمة الملف الفعلية (magic bytes)
    const detected = detectImageType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!detected || detected !== file.type) return json({ ok: false, error: "BAD_TYPE" }, 400);

    const ext = detected === "image/png" ? "png" : detected === "image/webp" ? "webp" : detected === "image/gif" ? "gif" : "jpg";
    const key = `products/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;

    await env.IMAGES.put(key, file.stream(), {
      httpMetadata: { contentType: detected, cacheControl: "public, max-age=31536000" }
    });

    // Public URL — adjust if you use custom domain
    const base = env.R2_PUBLIC_URL || "";
    const url = base ? `${base.replace(/\/$/, "")}/${key}` : `/cdn-cgi/image/width=800,quality=85/${key}`;

    // If using r2.dev public bucket URL pattern
    const publicUrl = env.R2_PUBLIC_URL
      ? `${env.R2_PUBLIC_URL.replace(/\/$/, "")}/${key}`
      : null;

    return json({
      ok: true,
      key,
      url: publicUrl || url,
      message: publicUrl ? null : "ضع R2_PUBLIC_URL في Environment Variables لرابط عام مباشر"
    });
  } catch (e) {
    console.error("Upload error:", e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
