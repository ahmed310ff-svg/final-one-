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

// اقتراح ID (9 أرقام) + كلمة مرور قوية معًا داخل نافذة منبثقة فوق صفحة التسجيل.
// الأزرار الثلاثة: تأكيد ودخول المتجر (يحفظ الحساب فورًا) / نسخ البيانات / إلغاء (أو Esc أو الضغط برّه النافذة).
let suggested = null;
let suggestBusy = false;
const suggestModal = document.getElementById("suggestModal");
const suggestMsg = document.getElementById("suggestMsg");
const acceptBtn = document.getElementById("acceptSuggestBtn");
const copyBtn = document.getElementById("copySuggestBtn");
const cancelBtn = document.getElementById("cancelSuggestBtn");
function showSuggestMsg(text, isError) {
  if (!suggestMsg) return;
  suggestMsg.hidden = false;
  suggestMsg.textContent = text;
  suggestMsg.classList.toggle("err", !!isError);
}
function setSuggestBusy(busy) {
  suggestBusy = busy;
  [acceptBtn, copyBtn, cancelBtn].forEach(b => { if (b) b.disabled = busy; });
  if (acceptBtn) acceptBtn.textContent = busy ? "جاري إنشاء الحساب..." : "تأكيد ودخول المتجر";
}
let prevBodyOverflow = "";
function openSuggestModal() {
  if (!suggestModal) return;
  prevBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  suggestModal.hidden = false;
  if (acceptBtn) acceptBtn.focus();
}
function closeSuggestModal() {
  if (suggestBusy || !suggestModal) return;
  suggested = null;
  suggestModal.hidden = true;
  document.body.style.overflow = prevBodyOverflow;
  const sb = document.getElementById("suggestPwBtn");
  if (sb) sb.focus();
}
async function loadSuggestion() {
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
  return suggested;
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
if (suggestBtn && suggestModal) {
  suggestBtn.onclick = async () => {
    suggestBtn.disabled = true;
    try {
      await loadSuggestion();
      suggestMsg.hidden = true;
      openSuggestModal();
    } catch {
      MN.toast("تعذر اقتراح حساب — اكتب ID وكلمة مرور بنفسك", true);
    } finally {
      suggestBtn.disabled = false;
    }
  };
}
if (copyBtn) {
  copyBtn.onclick = async () => {
    if (!suggested || suggestBusy) return;
    const ok = await copyText("ID: " + suggested.id + "\nPassword: " + suggested.password);
    showSuggestMsg(ok ? "اتنسخوا بنجاح ✅ احفظهم في مكان آمن، وبعدين أكّد وادخل المتجر أو ألغِ." : "تعذر النسخ التلقائي — انسخ الـ ID وكلمة المرور يدويًا من النافذة.", !ok);
  };
}
if (suggestModal) {
  suggestModal.addEventListener("mousedown", e => { if (e.target === suggestModal) closeSuggestModal(); });
  document.addEventListener("keydown", e => {
    if (suggestModal.hidden) return;
    if (e.key === "Escape") { closeSuggestModal(); return; }
    if (e.key === "Tab") {
      const focusables = [acceptBtn, copyBtn, cancelBtn].filter(b => b && !b.disabled);
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}
if (cancelBtn) {
  cancelBtn.onclick = () => closeSuggestModal();
}
if (acceptBtn) {
  acceptBtn.onclick = async () => {
    if (!suggested || suggestBusy) return;
    setSuggestBusy(true);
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
        return;
      }
      const msg = {
        INVALID_ID: "المعرّف المقترح غير صالح",
        WEAK_PASSWORD: "كلمة المرور المقترحة ضعيفة",
        CHALLENGE_REQUIRED: "أكمل التحقق الأمني ثم حاول مرة أخرى",
        RATE_LIMIT: "محاولات كثيرة — انتظر قليلًا"
      }[d.error];
      if (d.error === "ID_TAKEN") {
        try { await loadSuggestion(); showSuggestMsg("المعرّف ده اتاخد — جبنا لك واحد جديد، راجعه وأكّد.", true); }
        catch { showSuggestMsg("المعرّف ده اتاخد — ألغِ النافذة واطلب اقتراحًا جديدًا.", true); }
      } else {
        showSuggestMsg(msg || "تعذر إنشاء الحساب — حاول مرة أخرى", true);
      }
    } catch {
      showSuggestMsg("خطأ في الاتصال — حاول مرة أخرى", true);
    } finally {
      setSuggestBusy(false);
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
