import { json } from "../../../lib/auth.js";

const MAX_SIZE = 2 * 1024 * 1024; // 2MB
const MAX_REQUEST_SIZE = MAX_SIZE + 128 * 1024; // allow multipart boundaries and fields
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function detectImageType(b) {
  const ascii = (from, len) => String.fromCharCode(...b.slice(from, from + len));
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "image/gif";
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  return null;
}

async function boundedMultipartRequest(request) {
  const declared = request.headers.get("Content-Length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_REQUEST_SIZE)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_SIZE) {
        try { await reader.cancel(); } catch (_) {}
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return new Request(request.url, { method: "POST", headers: request.headers, body: bytes });
  } catch (_) {
    try { await reader.cancel(); } catch (_) {}
    return null;
  }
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

    const boundedRequest = await boundedMultipartRequest(request);
    if (!boundedRequest) return json({ ok: false, error: "TOO_LARGE" }, 413);
    const form = await boundedRequest.formData();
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
    if (!env.R2_PUBLIC_URL) return json({ ok: false, error: "R2_PUBLIC_URL_NOT_CONFIGURED", message: "أضف R2_PUBLIC_URL قبل رفع الصور" }, 503);
    const key = `products/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;

    await env.IMAGES.put(key, file.stream(), {
      httpMetadata: { contentType: detected, cacheControl: "public, max-age=31536000" }
    });

    // Public URL — adjust if you use custom domain

    // If using r2.dev public bucket URL pattern
    const publicUrl = `${env.R2_PUBLIC_URL.replace(/\/$/, "")}/${key}`;

    return json({
      ok: true,
      key,
      url: publicUrl,
      message: null
    });
  } catch (e) {
    console.error("Upload error:", e);
    return json({ ok: false, error: "SERVER_ERROR" }, 500);
  }
}
