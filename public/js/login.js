const loginParams = new URLSearchParams(location.search);
const returnTo = loginParams.get("return") || loginParams.get("next");
function afterAuth(){ let safe="/"; try { const target=new URL(returnTo||"/",location.origin); if(target.origin===location.origin) safe=target.pathname+target.search+target.hash; } catch {} location.replace(safe); }
const tabs = document.querySelectorAll("[data-tab]");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

// Turnstile (اختياري): يُعرض فقط لو TURNSTILE_SITE_KEY مضبوط في الإنتاج، ويُرسل التوكن مع الدخول/التسجيل.
let turnstileToken = "";
function loadTurnstile(siteKey) {
  if (!siteKey) return;
  const box = document.getElementById("turnstileBox");
  if (!box) return;
  box.classList.remove("hidden");
  const render = () => {
    if (!window.turnstile) return;
    box.innerHTML = "";
    const div = document.createElement("div");
    div.className = "cf-turnstile";
    div.dataset.sitekey = siteKey;
    div.dataset.callback = "onTurnstileToken";
    box.appendChild(div);
    window.turnstile.render(div, { sitekey: siteKey, callback: token => { turnstileToken = token; } });
  };
  window.onTurnstileToken = token => { turnstileToken = token; };
  if (window.turnstile) { render(); return; }
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
  script.async = true; script.defer = true;
  script.onload = render;
  document.head.appendChild(script);
}
fetch("/api/shipping", { cache: "no-store" })
  .then(r => r.json())
  .then(d => { if (d && d.turnstile_site_key) loadTurnstile(d.turnstile_site_key); })
  .catch(() => {});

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
  return /^(?:\d{8}|\d{9})$/.test(n);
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
    MN.toast("أدخل معرّف 9 أرقام", true);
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
      body: JSON.stringify({ id, password, turnstile_token: turnstileToken || undefined })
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

// اقتراح ID (9 أرقام) + كلمة مرور قوية معًا: يُعرضا مرة واحدة.
// نسخ: ينسخ القيمتين ويحطهم في حقول النموذج (المسودة). تمام/OK: يحفظ الحساب ويدخل المتجر فورًا.
let suggested = null;
const suggestCard = document.getElementById("suggestCard");
const suggestMsg = document.getElementById("suggestMsg");
function showSuggestMsg(text, isError) {
  if (!suggestMsg) return;
  suggestMsg.style.display = "block";
  suggestMsg.textContent = text;
  suggestMsg.style.color = isError ? "var(--error,#e57373)" : "";
}
function refillDraft() {
  if (!suggested) return;
  const idEl = document.getElementById("regId");
  const passEl = document.getElementById("regPass");
  const pass2El = document.getElementById("regPass2");
  if (idEl) idEl.value = suggested.id;
  if (passEl) passEl.value = suggested.password;
  if (pass2El) pass2El.value = suggested.password;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {}
    ta.remove(); return ok;
  }
}
const suggestBtn = document.getElementById("suggestPwBtn");
if (suggestBtn && suggestCard) {
  suggestBtn.onclick = async () => {
    suggestBtn.disabled = true;
    try {
      const r = await fetch("/api/suggest-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      const d = await r.json().catch(() => ({}));
      if (!d.ok || !d.id || !d.password) throw new Error("SUGGEST_FAILED");
      suggested = { id: d.id, password: d.password };
      document.getElementById("sugId").textContent = d.id;
      document.getElementById("sugPw").textContent = d.password;
      suggestCard.hidden = false;
      suggestMsg.style.display = "none";
    } catch {
      MN.toast("تعذر اقتراح حساب — اكتب ID وكلمة مرور بنفسك", true);
    } finally {
      suggestBtn.disabled = false;
    }
  };
}
const copyBtn = document.getElementById("copySuggestBtn");
if (copyBtn) {
  copyBtn.onclick = async () => {
    if (!suggested) return;
    refillDraft();
    const ok = await copyText("ID: " + suggested.id + "\nPassword: " + suggested.password);
    showSuggestMsg(ok ? "اتنسخوا واتحطوا في النموذج (المسودة). احفظهم في مكان آمن." : "اتحطوا في النموذج (المسودة). انسخهم يدويًا من البطاقة.", !ok);
  };
}
const refillBtn = document.getElementById("refillSuggestBtn");
if (refillBtn) {
  refillBtn.onclick = () => {
    if (!suggested) return;
    refillDraft();
    showSuggestMsg("اتحطوا في النموذج (المسودة). راجعهم واضغط إنشاء حساب.", false);
  };
}
const cancelBtn = document.getElementById("cancelSuggestBtn");
if (cancelBtn && suggestCard) {
  cancelBtn.onclick = () => { suggested = null; suggestCard.hidden = true; };
}
const acceptBtn = document.getElementById("acceptSuggestBtn");
if (acceptBtn) {
  acceptBtn.onclick = async () => {
    if (!suggested) return;
    acceptBtn.disabled = true;
    try {
      const r = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: suggested.id, password: suggested.password, turnstile_token: turnstileToken || undefined })
      });
      const d = await r.json().catch(() => ({}));
      if (d.ok) {
        MN.toast("تم إنشاء الحساب — مرحبًا بك في المتجر");
        afterAuth();
      } else {
        const msg = {
          ID_TAKEN: "المعرّف ده اتاخد — اطلب اقتراحًا تانيًا",
          INVALID_ID: "المعرّف المقترح غير صالح",
          WEAK_PASSWORD: "كلمة المرور المقترحة ضعيفة",
          CHALLENGE_REQUIRED: "أكمل التحقق الأمني ثم حاول مرة أخرى",
          RATE_LIMIT: "محاولات كثيرة — انتظر قليلًا"
        }[d.error] || d.error || "تعذر إنشاء الحساب";
        showSuggestMsg(msg, true);
        if (d.error === "ID_TAKEN") { suggested = null; suggestCard.hidden = true; }
        acceptBtn.disabled = false;
      }
    } catch {
      showSuggestMsg("خطأ في الاتصال — حاول مرة أخرى", true);
      acceptBtn.disabled = false;
    }
  };
}

registerForm.onsubmit = async e => {
  e.preventDefault();
  const id = normDigits(document.getElementById("regId").value);
  const password = document.getElementById("regPass").value;
  const password2 = document.getElementById("regPass2").value;
  if (!validId(id)) {
    MN.toast("أدخل معرّف 9 أرقام", true);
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
      body: JSON.stringify({ id, password, turnstile_token: turnstileToken || undefined })
    });
    const d = await r.json();
    if (d.ok) {
      MN.toast("تم إنشاء الحساب بنجاح");
      afterAuth();
    } else {
      const msg = {
        INVALID_ID: "المعرّف غير صالح",
        WEAK_PASSWORD: "كلمة المرور ضعيفة",
        EXISTS: "هذا المعرّف مسجّل مسبقاً",
        ID_TAKEN: "هذا المعرّف مسجّل مسبقاً"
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
