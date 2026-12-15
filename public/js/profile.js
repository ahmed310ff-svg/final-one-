(async () => {
  const me = await MN.me();
  if (!me?.ok) {
    location.href = "/login.html?return=" + encodeURIComponent("/profile.html");
    return;
  }

  const $ = id => document.getElementById(id);

  const GOVERNORATES = [
    "القاهرة", "الجيزة", "الإسكندرية", "القليوبية", "البحيرة", "المنوفية", "الغربية",
    "الدقهلية", "كفر الشيخ", "دمياط", "بورسعيد", "الإسماعيلية", "السويس", "الشرقية",
    "الفيوم", "بني سويف", "المنيا", "أسيوط", "سوهاج", "قنا", "الأقصر", "أسوان",
    "البحر الأحمر", "شمال سيناء", "جنوب سيناء", "مطروح", "الوادي الجديد"
  ];
  $("addressGov").innerHTML += "<option>" + GOVERNORATES.join("</option><option>") + "</option>";

  const load = async () => {
    const [pr, ar] = await Promise.all([
      fetch("/api/profile").then(r => r.json()),
      fetch("/api/addresses").then(r => r.json())
    ]);

    if (pr.ok) {
      $("customerName").value = pr.profile.customer_name || "";
      $("profilePhone").value = pr.profile.phone || "";
      $("accountId").value = pr.profile.id || "";
      $("addressName").value = pr.profile.customer_name || "";
      $("addressPhone").value = pr.profile.phone || "";
    }

    const list = ar.addresses || [];
    $("addressList").innerHTML = list.length ? list.map(a => `
      <article class="saved-address">
        <div><b>${MN.esc(a.label)}</b>${a.is_default ? " · الافتراضي" : ""}</div>
        <p>${MN.esc(a.customer_name)} · ${MN.esc(a.phone)}</p>
        <p>${MN.esc(a.governorate)} — ${MN.esc(a.address)}</p>
        <div class="address-actions">
          ${a.is_default
            ? '<span class="success-text">العنوان الافتراضي</span>'
            : `<button type="button" class="text-link" data-default="${MN.esc(a.id)}">تعيين كافتراضي</button>`}
          <button type="button" class="text-link danger-link" data-delete="${MN.esc(a.id)}">حذف العنوان</button>
        </div>
      </article>`).join("") : '<p class="muted-note">لم تحفظ أي عنوان بعد.</p>';

    document.querySelectorAll("[data-default]").forEach(b => b.onclick = async () => {
      const r = await fetch("/api/addresses/" + encodeURIComponent(b.dataset.default), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_default: true })
      });
      if (r.ok) load();
      else MN.toast("تعذر تحديث العنوان", true);
    });

    document.querySelectorAll("[data-delete]").forEach(b => b.onclick = async () => {
      if (!confirm("هل تريد حذف هذا العنوان؟")) return;
      const r = await fetch("/api/addresses/" + encodeURIComponent(b.dataset.delete), { method: "DELETE" });
      if (r.ok) load();
      else MN.toast("تعذر حذف العنوان", true);
    });
  };

  await load();

  $("profileForm").onsubmit = async e => {
    e.preventDefault();
    const r = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name: $("customerName").value,
        phone: $("profilePhone").value
      })
    });
    const d = await r.json();
    $("profileMsg").textContent = d.ok
      ? "تم حفظ بياناتك."
      : d.error === "BAD_PHONE" ? "رقم الهاتف غير صحيح." : "راجع الاسم المدخل.";
    $("profileMsg").className = d.ok ? "success-text" : "error-text";
  };

  $("addressForm").onsubmit = async e => {
    e.preventDefault();
    const r = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: $("addressLabel").value,
        customer_name: $("addressName").value,
        phone: $("addressPhone").value,
        governorate: $("addressGov").value,
        address: $("addressText").value
      })
    });
    const d = await r.json();
    $("addressMsg").textContent = d.ok
      ? "تم حفظ العنوان."
      : d.error === "ADDRESS_LIMIT" ? "يمكنك حفظ 10 عناوين كحد أقصى." : "راجع بيانات العنوان ورقم الهاتف.";
    $("addressMsg").className = d.ok ? "success-text" : "error-text";
    if (d.ok) {
      $("addressForm").reset();
      $("addressLabel").value = "المنزل";
      await load();
    }
  };
})();
