import { getUser } from "../lib/auth.js";

// الصفحة الرئيسية مفتوحة للزوار. الأدمن وطلباتي محميين.
// Cloudflare Pages يقدّم الصفحة على /admin و /admin.html معاً، لذلك نطبّع المسار قبل الفحص.
export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  let path = url.pathname;
  try { path = decodeURIComponent(path); } catch (_) { return new Response("Bad Request", { status: 400 }); }
  const norm = path.replace(/\/{2,}/g, "/").replace(/\/+$/, "").toLowerCase().replace(/\.html$/, "") || "/";

  const isAdminPage = norm === "/admin";
  const isOrdersPage = norm === "/orders";

  if (!isAdminPage && !isOrdersPage) return next();

  let user = null;
  try { user = await getUser(env, request); } catch (e) {}

  const nextParam = isAdminPage ? "/admin.html" : "/orders.html";
  if (!user) return Response.redirect(url.origin + "/login.html?next=" + encodeURIComponent(nextParam), 302);
  if (isAdminPage && !user.is_admin) return Response.redirect(url.origin + "/", 302);

  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "private, no-store");
  return out;
}
