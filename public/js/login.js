const loginParams = new URLSearchParams(location.search);
const returnTo = loginParams.get("return") || loginParams.get("next");
function afterAuth(){ let safe="/"; try { const target=new URL(returnTo||"/",location.origin); if(target.origin===location.origin) safe=target.pathname+target.search+target.hash; } catch {} location.replace(safe); }
const tabs = document.querySelectorAll("[data-tab]");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

function normDigits(s) {
  return String(s || "").replace(/[٠-٩۰-۹]/g, d => {
    const ar = "٠١٢٣٤٥٦٧٨٩".indexOf(d);
    if (ar !== -1) return String(ar);
    const fa = "۰۱۲۳۴۵۶۷۸۹".indexOf(d);
    return fa !== -1 ? String(fa) : d;
  }).replace(/\s+/g, "").trim();
}

function validId(id) {
  const n = normDigits(id);
  return /^(?:01[0125]\d{8}|\d{8})$/.test(n);
}

tabs.forEach(t => t.onclick = () => {
  tabs.forEach(x => x.classList.toggle("active", x === t));
  const isLogin = t.dataset.tab === "login";
  loginForm.classList.toggle("hidden", !isLogin);
  registerForm.classList.toggle("hidden", isLogin);
});

loginForm.onsubmit = async e => {
  e.preventDefault();
  const id = normDigits(document.getElementById("loginId").value);
  const password = document.getElementById("loginPass").value;
  if (!validId(id)) {
    MN.toast("أدخل رقم موبايل صحيح أو معرّف من 8 أرقام", true);
    return;
  }
  if (!password) {
    MN.toast("كلمة المرور قصيرة جداً", true);
    return;
  }
  const btn = document.getElementById("loginBtn");
  btn.disabled = true;
  btn.textContent = "جاري الدخول...";
  try {
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, password })
    });
    const d = await r.json();
    if (d.ok) {
      MN.toast("تم الدخول بنجاح");
      afterAuth();
    } else {
      const msg = {
        BAD_CREDENTIALS: "رقم أو كلمة مرور غير صحيحة",
        RATE_LIMIT: "محاولات كثيرة — انتظر قليلاً", CHALLENGE_REQUIRED: "أكمل التحقق الأمني ثم حاول مرة أخرى"
      }[d.error] || d.error || "تعذر الدخول";
      MN.toast(msg, true);
    }
  } catch {
    MN.toast("خطأ في الاتصال", true);
  } finally {
    btn.disabled = false;
    btn.textContent = "دخول";
  }
};

registerForm.onsubmit = async e => {
  e.preventDefault();
  const id = normDigits(document.getElementById("regId").value);
  const password = document.getElementById("regPass").value;
  const password2 = document.getElementById("regPass2").value;
  if (!validId(id)) {
    MN.toast("أدخل رقم موبايل صحيح أو معرّف من 8 أرقام", true);
    return;
  }
  if (password.length < 12) {
    MN.toast("كلمة المرور يجب أن تكون 12 حرفاً على الأقل", true);
    return;
  }
  if (password !== password2) {
    MN.toast("كلمتا المرور غير متطابقتين", true);
    return;
  }
  const btn = document.getElementById("regBtn");
  btn.disabled = true;
  btn.textContent = "جاري الإنشاء...";
  try {
    const r = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, password })
    });
    const d = await r.json();
    if (d.ok) {
      MN.toast("تم إنشاء الحساب بنجاح");
      afterAuth();
    } else {
      const msg = {
        INVALID_ID: "رقم غير صالح",
        WEAK_PASSWORD: "كلمة المرور ضعيفة",
        EXISTS: "هذا الرقم مسجّل مسبقاً",
        ID_TAKEN: "هذا الرقم مسجّل مسبقاً"
      }[d.error] || d.error || "تعذر إنشاء الحساب";
      MN.toast(msg, true);
    }
  } catch {
    MN.toast("خطأ في الاتصال", true);
  } finally {
    btn.disabled = false;
    btn.textContent = "إنشاء حساب";
  }
};
