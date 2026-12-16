/* Auth: POST /api/login, POST /api/register, POST /api/suggest-login.
   Turnstile widget appears only when /api/shipping returns a site key. */
const loginParams = new URLSearchParams(location.search);
const returnTo = loginParams.get('return') || loginParams.get('next');
function afterAuth(message) {
  let safe = '/';
  try {
    const target = new URL(returnTo || '/', location.origin);
    if (target.origin === location.origin) safe = target.pathname + target.search + target.hash;
  } catch (e) {}
  if (message) { try { sessionStorage.setItem('mn_flash_message', message); } catch (e) {} }
  location.replace(safe);
}
const tabs = document.querySelectorAll('[data-tab]');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const validId = id => /^(?:\d{8}|\d{9})$/.test(MN.normalizeDigits(id));

tabs.forEach(t => t.onclick = () => {
  tabs.forEach(x => x.classList.toggle('active', x === t));
  const isLogin = t.dataset.tab === 'login';
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
});

/* Turnstile (optional): token is sent with login/register when enabled server-side */
let turnstileToken = '';
function loadTurnstile(siteKey) {
  if (!siteKey) return;
  const box = document.getElementById('turnstileBox');
  if (!box) return;
  box.hidden = false;
  const render = () => {
    if (!window.turnstile) return;
    box.innerHTML = '';
    const div = document.createElement('div');
    div.className = 'cf-turnstile';
    div.dataset.sitekey = siteKey;
    box.appendChild(div);
    window.turnstile.render(div, { sitekey: siteKey, callback: token => { turnstileToken = token; } });
  };
  if (window.turnstile) { render(); return; }
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
  script.async = true; script.defer = true;
  script.onload = render;
  document.head.appendChild(script);
}
fetch('/api/shipping', { cache: 'no-store' })
  .then(r => r.json())
  .then(d => { if (d && d.turnstile_site_key) loadTurnstile(d.turnstile_site_key); })
  .catch(() => {});

loginForm.onsubmit = async e => {
  e.preventDefault();
  const id = MN.normalizeDigits(document.getElementById('loginId').value);
  const password = document.getElementById('loginPass').value;
  if (!validId(id)) { MN.toast('أدخل معرّفًا رقميًا من 9 أرقام', true); return; }
  if (!password) { MN.toast('أدخل كلمة المرور', true); return; }
  const btn = document.getElementById('loginBtn');
  btn.disabled = true; btn.textContent = 'جاري الدخول...';
  try {
    const r = await MN.req('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password, turnstile_token: turnstileToken || undefined })
    });
    const d = r.data;
    if (d.ok) { afterAuth('تم تسجيل الدخول بنجاح.'); return; }
    const msgs = {
      BAD_CREDENTIALS: 'المعرّف أو كلمة المرور غير صحيحة',
      RATE_LIMIT: 'محاولات كثيرة — انتظر قليلًا',
      CHALLENGE_REQUIRED: 'أكمل التحقق الأمني ثم حاول مرة أخرى',
      BAD_REQUEST: 'بيانات غير مكتملة'
    };
    MN.toast(msgs[d.error] || 'تعذر تسجيل الدخول. راجع البيانات وحاول مرة أخرى.', true);
  } catch (err) { MN.toast('تعذر الاتصال. تحقق من اتصالك وحاول مرة أخرى.', true); }
  finally { btn.disabled = false; btn.textContent = 'دخول'; }
};
/* ---------- Suggested credentials modal (POST /api/suggest-login, then /api/register on confirm) ---------- */
let suggested = null, suggestBusy = false;
const suggestModal = document.getElementById('suggestModal');
const suggestMsg = document.getElementById('suggestMsg');
const acceptBtn = document.getElementById('acceptSuggestBtn');
const copyBtn = document.getElementById('copySuggestBtn');
const cancelBtn = document.getElementById('cancelSuggestBtn');
function showSuggestMsg(text, isError) {
  if (!suggestMsg) return;
  suggestMsg.hidden = false;
  suggestMsg.textContent = text;
  suggestMsg.classList.toggle('err', !!isError);
}
function setSuggestBusy(busy) {
  suggestBusy = busy;
  [acceptBtn, copyBtn, cancelBtn].forEach(b => { if (b) b.disabled = busy; });
  if (acceptBtn) acceptBtn.textContent = busy ? 'جاري إنشاء الحساب...' : 'تأكيد ودخول المتجر';
}
let prevBodyOverflow = '';
function openSuggestModal() {
  if (!suggestModal) return;
  prevBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  suggestModal.hidden = false;
  if (acceptBtn) acceptBtn.focus();
}
function closeSuggestModal() {
  if (suggestBusy || !suggestModal) return;
  suggested = null;
  suggestModal.hidden = true;
  document.body.style.overflow = prevBodyOverflow;
  const sb = document.getElementById('suggestPwBtn');
  if (sb) sb.focus();
}
async function loadSuggestion() {
  const r = await MN.req('/api/suggest-login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({})
  });
  const d = r.data;
  if (!d.ok || !d.id || !d.password) throw new Error(d.error || 'SUGGEST_FAILED');
  suggested = { id: d.id, password: d.password };
  document.getElementById('sugId').textContent = d.id;
  document.getElementById('sugPw').textContent = d.password;
  return suggested;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {}
    ta.remove(); return ok;
  }
}
const suggestBtn = document.getElementById('suggestPwBtn');
if (suggestBtn && suggestModal) {
  suggestBtn.onclick = async () => {
    suggestBtn.disabled = true;
    try {
      await loadSuggestion();
      suggestMsg.hidden = true;
      openSuggestModal();
    } catch (e) { MN.toast('تعذر اقتراح بيانات الحساب. أدخل المعرّف وكلمة المرور يدويًا.', true); }
    finally { suggestBtn.disabled = false; }
  };
}
if (copyBtn) copyBtn.onclick = async () => {
  if (!suggested || suggestBusy) return;
  const ok = await copyText('المعرّف: ' + suggested.id + '\nكلمة المرور: ' + suggested.password);
  showSuggestMsg(ok ? 'تم نسخ بيانات الحساب. احفظها في مكان آمن، ثم أكّد للمتابعة أو ألغِ.' : 'تعذر النسخ تلقائيًا. انسخ المعرّف وكلمة المرور من النافذة.', !ok);
};
if (suggestModal) {
  suggestModal.addEventListener('mousedown', e => { if (e.target === suggestModal) closeSuggestModal(); });
  document.addEventListener('keydown', e => {
    if (suggestModal.hidden) return;
    if (e.key === 'Escape') { closeSuggestModal(); return; }
    if (e.key === 'Tab') {
      const f = [acceptBtn, copyBtn, cancelBtn].filter(b => b && !b.disabled);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
}
if (cancelBtn) cancelBtn.onclick = () => closeSuggestModal();
if (acceptBtn) acceptBtn.onclick = async () => {
  if (!suggested || suggestBusy) return;
  setSuggestBusy(true);
  try {
    const r = await MN.req('/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: suggested.id, password: suggested.password, turnstile_token: turnstileToken || undefined })
    });
    const d = r.data;
    if (d.ok) { afterAuth('تم إنشاء الحساب بنجاح.'); return; }
    if (d.error === 'ID_TAKEN') {
      try { await loadSuggestion(); showSuggestMsg('المعرّف مستخدم بالفعل. اقترحنا معرّفًا جديدًا؛ راجعه ثم أكّد.', true); }
      catch (e) { showSuggestMsg('المعرّف مستخدم بالفعل. ألغِ النافذة واطلب اقتراحًا جديدًا.', true); }
      return;
    }
    const msgs = { INVALID_ID: 'المعرّف المقترح غير صالح', WEAK_PASSWORD: 'كلمة المرور المقترحة ضعيفة', CHALLENGE_REQUIRED: 'أكمل التحقق الأمني ثم حاول مرة أخرى', RATE_LIMIT: 'محاولات كثيرة — انتظر قليلًا' };
    showSuggestMsg(msgs[d.error] || 'تعذر إنشاء الحساب — حاول مرة أخرى', true);
  } catch (e) { showSuggestMsg('خطأ في الاتصال — حاول مرة أخرى', true); }
  finally { setSuggestBusy(false); }
};
registerForm.onsubmit = async e => {
  e.preventDefault();
  const id = MN.normalizeDigits(document.getElementById('regId').value);
  const password = document.getElementById('regPass').value;
  const password2 = document.getElementById('regPass2').value;
  if (!validId(id)) { MN.toast('أدخل معرّفًا رقميًا من 9 أرقام', true); return; }
  if (password.length < 12) { MN.toast('كلمة المرور يجب أن تكون 12 حرفًا على الأقل', true); return; }
  if (password !== password2) { MN.toast('كلمتا المرور غير متطابقتين', true); return; }
  const btn = document.getElementById('regBtn');
  btn.disabled = true; btn.textContent = 'جاري الإنشاء...';
  try {
    const r = await MN.req('/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password, turnstile_token: turnstileToken || undefined })
    });
    const d = r.data;
    if (d.ok) { afterAuth('تم إنشاء الحساب بنجاح.'); return; }
    const msgs = {
      INVALID_ID: 'المعرّف غير صالح',
      WEAK_PASSWORD: 'كلمة المرور ضعيفة — 12 حرفًا على الأقل وتجنّب الكلمات الشائعة',
      ID_TAKEN: 'هذا المعرّف مسجّل مسبقًا',
      RATE_LIMIT: 'محاولات كثيرة — انتظر قليلًا',
      CHALLENGE_REQUIRED: 'أكمل التحقق الأمني ثم حاول مرة أخرى'
    };
    MN.toast(msgs[d.error] || 'تعذر إنشاء الحساب. راجع البيانات وحاول مرة أخرى.', true);
  } catch (err) { MN.toast('تعذر الاتصال. تحقق من اتصالك وحاول مرة أخرى.', true); }
  finally { btn.disabled = false; btn.textContent = 'إنشاء حساب'; }
};

