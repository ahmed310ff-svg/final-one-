async function loadContact() {
  try {
    const r = await fetch("/api/shipping");
    const d = await r.json();
    if (!d?.ok) throw new Error("shipping unavailable");

    const a = document.getElementById("contactWhatsapp");
    const details = document.getElementById("contactDetails");
    const parts = [];
    if (d.whatsapp_number) {
      a.href = "https://wa.me/" + String(d.whatsapp_number).replace(/\D/g, "");
      a.style.display = "";
    } else {
      a.style.display = "none";
      parts.push("التواصل عبر واتساب غير متاح حاليًا");
    }
    if (d.store_phone) parts.push("الهاتف: " + d.store_phone);
    details.textContent = parts.join(" · ");

    const eta = document.getElementById("contactDelivery");
    if (eta) {
      eta.textContent = `توصيل لكل محافظات مصر خلال ${d.delivery_min_days || 2}–${d.delivery_max_days || 5} أيام عمل`;
    }
  } catch (_) {
    const a = document.getElementById("contactWhatsapp");
    if (a) a.style.display = "none";
    const details = document.getElementById("contactDetails");
    if (details) details.textContent = "تعذر تحميل بيانات التواصل حاليًا — حاول مرة أخرى لاحقًا";
  }
}
loadContact();
