import { getUser } from "../lib/auth.js";

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
};

function harden(response, url) {
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!out.headers.has(name)) out.headers.set(name, value);
  }
  if (url.protocol === "https:" && !out.headers.has("Strict-Transport-Security")) {
    out.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return out;
}

// Pages' _headers file only applies to static-asset responses; Function responses
// must receive the same headers from the Response object itself.
export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  let path = url.pathname;
  try { path = decodeURIComponent(path); } catch (_) {
    return harden(new Response("Bad Request", { status: 400 }), url);
  }
  if (["POST","PUT","PATCH","DELETE"].includes(request.method.toUpperCase())) {
    const origin=request.headers.get("Origin");
    if(origin) { try { if(new URL(origin).origin!==url.origin) return harden(new Response("Forbidden",{status:403}),url); } catch { return harden(new Response("Forbidden",{status:403}),url); } }
    else {
      // طلب تعديل بدون Origin وبدون Sec-Fetch-Site: لو فيه كوكي جلسة نرفضه (محاولة CSRF عبر عميل غير متصفح).
      // الكرون الخارجي لا يحمل كوكي، فيمرّ طبيعيًا ويتحقق منه بمسار الـ Bearer بدلًا من ذلك.
      const hasSessionCookie = /(?:^|;\s*)__Host-session=/.test(request.headers.get("Cookie") || "");
      const fetchSite = (request.headers.get("Sec-Fetch-Site") || "").toLowerCase();
      if (hasSessionCookie && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
        return harden(new Response("Forbidden",{status:403}),url);
      }
    }
  }
  const norm = path.replace(/\/{2,}/g, "/").replace(/\/+$/, "").toLowerCase().replace(/\.html$/, "") || "/";
  const isAdminPage = norm === "/admin";
  const isOrdersPage = norm === "/orders";

  if (isAdminPage || isOrdersPage) {
    let user = null;
    try { user = await getUser(env, request); } catch (_) {}
    const nextParam = isAdminPage ? "/admin.html" : "/orders.html";
    if (!user) return harden(Response.redirect(url.origin + "/login.html?next=" + encodeURIComponent(nextParam), 302), url);
    if (isAdminPage && !user.is_admin) return harden(Response.redirect(url.origin + "/", 302), url);
  }

  const response = await next();
  const out = harden(response, url);
  if (isAdminPage || isOrdersPage) out.headers.set("Cache-Control", "private, no-store");
  return out;
}
