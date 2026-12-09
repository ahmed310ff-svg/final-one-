import { getUser } from "../lib/auth.js";

// الصفحة الرئيسية مفتوحة للزوار. الأدمن وطلباتي محميين.
export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const path = url.pathname;

  const isAdminPage = path === "/admin.html";
  const isOrdersPage = path === "/orders.html";

  if (!isAdminPage && !isOrdersPage) return next();

  let user = null;
  try { user = await getUser(env, request); } catch (e) {}

  if (!user) return Response.redirect(url.origin + "/login.html?next=" + encodeURIComponent(path), 302);
  if (isAdminPage && !user.is_admin) return Response.redirect(url.origin + "/", 302);

  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "private, no-store");
  return out;
}
