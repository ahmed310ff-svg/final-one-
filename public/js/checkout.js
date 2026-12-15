(function () {
  const getItems = () => {
    const current = MN.cart.get();
    if (current.length && document.visibilityState === "visible") {
      // Re-read on every access so quantities edited in another tab stay in sync.
      return current;
    }
    return current;
  };
  const items = getItems();
  if (!items.length) {
    document.getElementById("checkoutRoot").innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <h3>سلتك فارغة</h3>
        <p>أضف قطعاً قبل إتمام الطلب</p>
        <a href="/collections.html" class="btn btn-outline" style="margin-top:24px">تصفح المجموعة</a>
      </div>`;
    return;
  }

  let shippingFee = 0;
  let freeShippingOver = 1000, deliveryMinDays = 2, deliveryMaxDays = 5;
  let shippingRates = {
    "القاهرة":40,"الجيزة":40,"الإسكندرية":45,"القليوبية":45,"البحيرة":50,
    "المنوفية":50,"الغربية":50,"الدقهلية":50,"كفر الشيخ":55,"دمياط":55,
    "بورسعيد":55,"الإسماعيلية":55,"السويس":55,"الشرقية":50,"الفيوم":55,
    "بني سويف":60,"المنيا":65,"أسيوط":70,"سوهاج":75,"قنا":80,"الأقصر":80,
    "أسوان":85,"البحر الأحمر":90,"شمال سيناء":90,"جنوب سيناء":95,
    "مطروح":85,"الوادي الجديد":100
  };
  let discount = 0;
  let couponCode = "";
  let savedAddresses = [];
  function addBusinessDays(days){const d=new Date();let n=0;while(n<days){d.setDate(d.getDate()+1);if(d.getDay()!==5&&d.getDay()!==6)n++;}return d;}
  function updateEta(gov){const el=document.getElementById('deliveryEstimate');if(!el)return;if(!gov){el.textContent='موعد التوصيل التقديري يظهر بعد اختيار المحافظة.';return;}const a=addBusinessDays(deliveryMinDays),b=addBusinessDays(deliveryMaxDays);el.textContent=`موعد التوصيل المتوقع إلى ${gov}: من ${a.toLocaleDateString('ar-EG')} إلى ${b.toLocaleDateString('ar-EG')} (تقديري، أيام العمل).`;}


  function normDigits(s) {
    return String(s || "").replace(/[٠-٩۰-۹]/g, d => {
      const ar = "٠١٢٣٤٥٦٧٨٩".indexOf(d);
      if (ar !== -1) return String(ar);
      const fa = "۰۱۲۳۴۵۶۷۸۹".indexOf(d);
      return fa !== -1 ? String(fa) : d;
    }).replace(/\s+/g, "").trim();
  }

  function validPhone(p) {
    return /^01[0125]\d{8}$/.test(normDigits(p));
  }

  function renderSummary() {
    const currentItems = getItems();
    const sub = MN.cart.total();
    document.getElementById("summaryItems").innerHTML = currentItems.map(it => `
      <div class="summary-item">
        <img src="${MN.esc(it.img||"")}" alt="${MN.esc(it.name||"")}" loading="lazy">
        <div>
          <div class="name">${MN.esc(it.name)}</div>
          <div class="detail">${it.color?MN.esc(it.color)+" · ":""}${it.size?MN.esc(it.size):""} × ${it.qty||1}</div>
        </div>
        <div style="font-size:13px">${MN.money((it.price||0)*(it.qty||1))}</div>
      </div>
    `).join("");
    document.getElementById("subtotal").textContent = MN.money(sub);
    const governorate = document.getElementById("governorate").value;
    const freeShipping = Math.max(0, sub - discount) >= freeShippingOver;
    updateEta(governorate);
    shippingFee = freeShipping ? 0 : (shippingRates[governorate] ?? 0);
    document.getElementById("shippingCost").textContent =
      freeShipping ? "مجاني" : (governorate ? MN.money(shippingFee) : "اختر المحافظة");
    const hint = document.getElementById("shippingHint");
    if (hint) hint.textContent = freeShipping
      ? "مبروك! حصلت على شحن مجاني."
      : `تُحسب تكلفة الشحن حسب المحافظة، والشحن مجاني للطلبات من ${freeShippingOver.toLocaleString('ar-EG')} ج.م.`;
    const discRow = document.getElementById("discountRow");
    if (discount > 0) {
      discRow.style.display = "";
      document.getElementById("discountVal").textContent = "− " + MN.money(discount);
    } else discRow.style.display = "none";
    document.getElementById("grandTotal").textContent = MN.money(Math.max(0, sub + shippingFee - discount));

    const shipBox = document.getElementById("checkoutFreeShipping");
    if (shipBox) {
      const net = Math.max(0, sub - discount);
      const remaining = Math.max(0, freeShippingOver - net);
      const pct = freeShippingOver > 0 ? Math.min(100, Math.round((net / freeShippingOver) * 100)) : 100;
      shipBox.hidden = false;
      const txt = shipBox.querySelector("[data-free-shipping-text]");
      const fill = shipBox.querySelector("[data-free-shipping-fill]");
      if (txt) txt.innerHTML = remaining > 0
        ? `أضف <strong>${MN.money(remaining)}</strong> لتحصل على شحن مجاني`
        : "مبروك! حصلت على شحن مجاني لهذا الطلب";
      if (fill) fill.style.width = pct + "%";
    }
  }
  renderSummary();
  fetch('/api/shipping').then(r=>r.json()).then(cfg=>{if(cfg?.ok){freeShippingOver=Number(cfg.free_over)||1000;deliveryMinDays=Number(cfg.delivery_min_days)||2;deliveryMaxDays=Math.max(deliveryMinDays,Number(cfg.delivery_max_days)||5);shippingRates=cfg.governorates||shippingRates;renderSummary()}}).catch(()=>{});
  (async()=>{try{const me=await MN.me();if(!me?.ok){MN.toast('سجّل الدخول أولاً لإتمام الطلب',true);location.href='/login.html?return='+encodeURIComponent('/checkout.html');return;}const [pr,ar]=await Promise.all([fetch('/api/profile').then(r=>r.json()),fetch('/api/addresses').then(r=>r.json())]);if(pr.ok){const n=(pr.profile.customer_name||'').trim().split(/\s+/);document.getElementById('firstName').value=n.shift()||'';document.getElementById('lastName').value=n.join(' ');document.getElementById('phone').value=pr.profile.phone||'';}savedAddresses=ar.addresses||[];if(savedAddresses.length){const wrap=document.getElementById('savedAddressWrap'),sel=document.getElementById('savedAddress');wrap.style.display='';sel.innerHTML='<option value="">إدخال عنوان جديد</option>'+savedAddresses.map(a=>`<option value="${a.id}">${MN.esc(a.label)} — ${MN.esc(a.governorate)}</option>`).join('');sel.onchange=()=>{const a=savedAddresses.find(x=>String(x.id)===sel.value);if(!a)return;const n=(a.customer_name||'').trim().split(/\s+/);document.getElementById('firstName').value=n.shift()||'';document.getElementById('lastName').value=n.join(' ');document.getElementById('phone').value=a.phone;document.getElementById('governorate').value=a.governorate;document.getElementById('address').value=a.address;document.getElementById('city').value='';renderSummary();};const preferred=savedAddresses.find(a=>a.is_default);if(preferred){sel.value=String(preferred.id);sel.onchange();}}}catch(e){console.warn('Prefill skipped',e);}})();

  // clear error on input
  ["firstName","lastName","phone","city","address","governorate"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const clear = () => clearErrorFor(id);
    el.addEventListener("input", clear);
    el.addEventListener("change", clear);
  });

  document.getElementById("governorate").addEventListener("change", renderSummary);

  document.getElementById("applyCoupon").onclick = async () => {
    const code = document.getElementById("coupon").value.trim();
    const msg = document.getElementById("couponMsg");
    if (!code) return;
    try {
      const r = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, lines: MN.cart.get().map(x => ({id:x.id,qty:x.qty})) })
      });
      const d = await r.json();
      if (d.ok && d.discount) {
        discount = Number(d.discount) || 0;
        couponCode = code;
        msg.textContent = "تم تطبيق الخصم بنجاح";
        msg.style.color = "var(--success)";
        renderSummary();
      } else {
        discount = 0; couponCode = "";
        const couponErrors = {
          UNAUTHORIZED: "سجّل دخولك أولاً لتطبيق كود الخصم",
          COUPON_INVALID: "كود الخصم غير صحيح أو غير متاح",
          COUPON_EXPIRED: "انتهت صلاحية كود الخصم",
          COUPON_MIN_ORDER: "قيمة الطلب لا تحقق الحد الأدنى للكوبون",
          COUPON_LIMIT: "تم استخدام الكوبون بالكامل",
          COUPON_USER_LIMIT: "وصلت إلى الحد المسموح لاستخدام هذا الكوبون"
        };
        msg.textContent = couponErrors[d.error] || "تعذر تطبيق كود الخصم";
        msg.style.color = "var(--error)";
        renderSummary();
      }
    } catch {
      msg.textContent = "تعذر التحقق من الكود";
      msg.style.color = "var(--error)";
    }
  };

  function setError(id, message) {
    const fg = document.getElementById("fg-" + id);
    const err = document.getElementById("err-" + id);
    if (fg) fg.classList.add("has-error");
    if (err && message) err.textContent = message;
    const field = document.getElementById(id);
    if (field) field.setAttribute("aria-invalid", "true");
  }

  function clearErrorFor(id) {
    const fg = document.getElementById("fg-" + id);
    if (fg) fg.classList.remove("has-error");
    const field = document.getElementById(id);
    if (field) field.removeAttribute("aria-invalid");
  }

  function clearAllErrors() {
    document.querySelectorAll(".form-group.has-error").forEach(el => el.classList.remove("has-error"));
    document.querySelectorAll("[aria-invalid='true']").forEach(el => el.removeAttribute("aria-invalid"));
  }

  function validate() {
    clearAllErrors();
    const firstName = document.getElementById("firstName").value.trim();
    const lastName = document.getElementById("lastName").value.trim();
    const phone = normDigits(document.getElementById("phone").value);
    const address = document.getElementById("address").value.trim();
    const city = document.getElementById("city").value.trim();
    const governorate = document.getElementById("governorate").value.trim();
    let firstBad = null;

    if (!firstName) { setError("firstName"); firstBad = firstBad || "firstName"; }
    if (!lastName) { setError("lastName"); firstBad = firstBad || "lastName"; }
    if (!validPhone(phone)) {
      setError("phone", phone ? "رقم الموبايل غير صحيح — مثال: 01012345678" : "أدخل رقم موبايل مصري صحيح (11 رقم)");
      firstBad = firstBad || "phone";
    }
    if (!governorate) { setError("governorate"); firstBad = firstBad || "governorate"; }
    if (!address || address.length < 5) {
      setError("address", address ? "العنوان قصير جداً — أضف تفاصيل أكثر" : "أدخل العنوان بالتفصيل");
      firstBad = firstBad || "address";
    }

    if (firstBad) {
      const el = document.getElementById(firstBad);
      if (el) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      MN.toast("راجع الحقول المظللة بالأحمر", true);
      return null;
    }

    return { firstName, lastName, phone, address, city, governorate };
  }

  window.addEventListener("storage", e => {
    if (e.key !== "mn_cart") return;
    if (!getItems().length) {
      location.reload();
      return;
    }
    renderSummary();
  });

  document.getElementById("checkoutRoot").addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    const target = e.target;
    if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON") return;
    e.preventDefault();
    document.getElementById("placeOrder").click();
  });

  document.getElementById("placeOrder").onclick = async () => {
    const data = validate();
    if (!data) return;

    // يجب تسجيل الدخول قبل إنشاء الطلب (الـ API يتطلب جلسة)
    const me = await MN.me();
    if (!me || !me.ok) {
      MN.toast("سجّل دخولك أولاً لإتمام الطلب", true);
      setTimeout(() => { location.href = "/login.html?return="+encodeURIComponent("/checkout.html"); }, 900);
      return;
    }

    const notes = document.getElementById("notes").value.trim();
    const btn = document.getElementById("placeOrder");
    btn.disabled = true;
    btn.textContent = "جاري إنشاء الطلب...";

    try {
      // شكل البيانات المطلوب من /api/order
      const payload = {
        name: data.firstName + " " + data.lastName,
        phone: data.phone,
        address: data.city ? `${data.address}، ${data.city}` : data.address,
        governorate: data.governorate,
        notes: notes || undefined,
        coupon_code: couponCode || "",
        lines: getItems().map(it => ({
          id: Number(it.id),
          qty: Number(it.qty || 1),
          size: it.size || ""
        }))
      };

      const r = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const d = await r.json();

      if (d.ok) {
        MN.cart.clear();
        updateCartBadge();
        location.href = "/order-success.html?order=" + encodeURIComponent(d.tracking_code || d.id || d.order_id || "");
        return;
      }

      const errMap = {
        BAD_NAME: "الاسم غير صالح — أدخل اسماً من حرفين على الأقل",
        BAD_PHONE: "رقم الموبايل غير صحيح",
        BAD_ADDRESS: "العنوان قصير أو غير مكتمل",
        BAD_GOVERNORATE: "اختر محافظة صحيحة من القائمة",
        EMPTY_CART: "السلة فارغة",
        MAX_QUANTITY: `الحد الأقصى ${d.max || 20} قطعة من المنتج الواحد في الطلب`,
        TOO_MANY_LINES: `الطلب يحتوي على أصناف كثيرة؛ الحد الأقصى ${d.max || 20} صنفاً`,
        OUT_OF_STOCK: "بعض المنتجات غير متاحة بالمخزون" + (d.product ? (" — " + d.product) : ""),
        BAD_SIZE: "المقاس غير متاح لهذا المنتج",
        UNAUTHORIZED: "يجب تسجيل الدخول أولاً",
        RATE_LIMIT: "طلبات كثيرة — انتظر دقيقة ثم أعد المحاولة",
        DUPLICATE_ORDER: "تم إرسال طلب مشابه للتو — انتظر دقيقة",
        BAD_REQUEST: "بيانات غير مكتملة",
        SERVER_ERROR: "خطأ في السيرفر — حاول لاحقاً"
      };

      if (d.error === "UNAUTHORIZED") {
        MN.toast(errMap.UNAUTHORIZED, true);
        setTimeout(() => { location.href = "/login.html?return="+encodeURIComponent("/checkout.html"); }, 900);
      } else if (d.error === "BAD_NAME") {
        setError("firstName", errMap.BAD_NAME);
        setError("lastName", errMap.BAD_NAME);
        document.getElementById("firstName").focus();
        MN.toast(errMap.BAD_NAME, true);
      } else if (d.error === "BAD_PHONE") {
        setError("phone", errMap.BAD_PHONE);
        document.getElementById("phone").focus();
        MN.toast(errMap.BAD_PHONE, true);
      } else if (d.error === "BAD_ADDRESS") {
        setError("address", errMap.BAD_ADDRESS);
        document.getElementById("address").focus();
        MN.toast(errMap.BAD_ADDRESS, true);
      } else if (d.error === "BAD_GOVERNORATE") {
        setError("governorate", errMap.BAD_GOVERNORATE);
        document.getElementById("governorate").focus();
        MN.toast(errMap.BAD_GOVERNORATE, true);
      } else {
        MN.toast(errMap[d.error] || d.error || "تعذر إنشاء الطلب", true);
      }

      btn.disabled = false;
      btn.textContent = "تأكيد الطلب";
    } catch (e) {
      MN.toast("حدث خطأ في الاتصال", true);
      btn.disabled = false;
      btn.textContent = "تأكيد الطلب";
    }
  };

})();
