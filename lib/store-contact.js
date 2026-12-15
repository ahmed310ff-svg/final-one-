/* ثابت تواصل الإدارة — مصدر وحيد لرقم الواتساب/الهاتف وإشعارات بريد الطلبات.
   أي تواصل مع الإدارة (واتساب أو هاتف) يتحول دائمًا إلى هذا الرقم،
   بغض النظر عن قيمة whatsapp_number/store_phone المحفوظة في قاعدة البيانات. */
export const ADMIN_WHATSAPP_NUMBER = "201064305933"; // wa.me (بصيغة دولية بدون +)
export const ADMIN_STORE_PHONE = "01064305933"; // العرض المحلي
export const ORDER_ADMIN_EMAIL = "ahmed310ff@gmail.com";

const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

/**
 * إشعار بريدي للإدارة عند إنشاء طلب جديد.
 * يفشل بهدوء دائمًا: أي خطأ (عدم ضبط مزود البريد، رفض، شبكة) لا يؤثر أبدًا على الطلب.
 * لا يُرسل شيء ما لم تُضبط متغيرات المزود في Cloudflare:
 *   RESEND_API_KEY            (سر — من لوحة Resend)
 *   ORDER_EMAIL_FROM          (مثل: Maison Noir <orders@your-domain.com> — نطاق مُتحقق منه في Resend)
 *   ORDER_ADMIN_EMAIL_NOTIFY  (اختياري — عنوان الإشعارات؛ الافتراضي ORDER_ADMIN_EMAIL أعلاه)
 */
export async function notifyAdminNewOrder(env, order) {
  try {
    const apiKey = env?.RESEND_API_KEY;
    const from = env?.ORDER_EMAIL_FROM;
    const to = env?.ORDER_ADMIN_EMAIL_NOTIFY || ORDER_ADMIN_EMAIL;
    if (!apiKey || !from || !to || !order) return { sent: false, reason: "not_configured" };

    const itemsHtml = (Array.isArray(order.items) ? order.items : [])
      .map((it) => {
        const meta = [it.color, it.size].filter(Boolean).join(" · ");
        return "<li>" + esc(it.name) + (meta ? " (" + esc(meta) + ")" : "") + " × " + esc(it.qty) + " = " + esc(it.price * it.qty) + " ج.م</li>";
      })
      .join("");
    const lines = [
      ["رقم الطلب", "#" + order.id],
      ["كود التتبع", order.tracking_code || "—"],
      ["العميل", order.customer_name || "—"],
      ["الهاتف", order.phone || "—"],
      ["العنوان", order.address || "—"],
      ["المحافظة", order.governorate || "—"],
      ["المجموع الفرعي", order.subtotal + " ج.م"],
      ["الشحن", order.shipping + " ج.م"],
      ["الخصم", (order.discount_amount || 0) + " ج.م" + (order.coupon_code ? " (" + order.coupon_code + ")" : "")],
      ["الإجمالي", order.total + " ج.م"],
      ["ملاحظات", order.notes || "—"],
    ];
    const rowsHtml = lines.map(([k, v]) => "<tr><td style=\"padding:4px 10px;color:#888\">" + esc(k) + "</td><td style=\"padding:4px 10px\"><b>" + esc(v) + "</b></td></tr>").join("");
    const html =
      "<div dir=\"rtl\" style=\"font-family:Arial,sans-serif;color:#222\">" +
      "<h2 style=\"margin:0 0 10px\">طلب جديد من MAISON NOIR — #" + esc(order.id) + "</h2>" +
      "<table style=\"border-collapse:collapse;font-size:14px\">" + rowsHtml + "</table>" +
      (itemsHtml ? "<h3 style=\"margin:16px 0 6px\">الأصناف</h3><ul style=\"font-size:14px;line-height:1.9\">" + itemsHtml + "</ul>" : "") +
      "<p style=\"margin-top:16px;color:#888;font-size:12px\">تم إنشاء هذا الإشعار تلقائيًا من متجر MAISON NOIR.</p></div>";
    const text =
      "طلب جديد من MAISON NOIR — #" + order.id + "\n" +
      lines.map(([k, v]) => k + ": " + v).join("\n") + "\n";

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: to,
        subject: "طلب جديد #" + order.id + " — MAISON NOIR (" + order.total + " ج.م)",
        html,
        text,
      }),
    });
    if (!res.ok) {
      console.error("Order email notify rejected", res.status, (await res.text().catch(() => "")).slice(0, 300));
      return { sent: false, reason: "rejected", status: res.status };
    }
    return { sent: true };
  } catch (e) {
    console.error("Order email notify failed", e && e.message ? e.message : e);
    return { sent: false, reason: "error" };
  }
}
