/* Profile: GET/PUT /api/profile, POST /api/password,
   GET/POST /api/addresses, PATCH/DELETE /api/addresses/:id */
(async () => {
  const me = await MN.me();
  if (!me || !me.ok) { location.href = '/login.html?return=' + encodeURIComponent('/profile.html'); return; }
  const $ = id => document.getElementById(id);
  let editingAddressId = null;

  try {
    const cfg = await MN.shipping();
    const govs = (cfg && cfg.governorates && Object.keys(cfg.governorates).length)
      ? Object.keys(cfg.governorates)
      : ['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'البحيرة', 'المنوفية', 'الغربية', 'الدقهلية', 'كفر الشيخ', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'الشرقية', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'شمال سيناء', 'جنوب سيناء', 'مطروح', 'الوادي الجديد'];
    $('addressGov').innerHTML += govs.map(g => '<option value="' + MN.esc(g) + '">' + MN.esc(g) + '</option>').join('');
  } catch (e) {}

  function addressCard(a) {
    return '<article class="saved-address">'
      + '<div><b>' + MN.esc(a.label || 'عنوان') + '</b>' + (a.is_default ? ' <span class="success-text">· الافتراضي</span>' : '') + '</div>'
      + '<p>' + MN.esc(a.customer_name) + ' · <span dir="ltr">' + MN.esc(a.phone) + '</span></p>'
      + '<p>' + MN.esc(a.governorate) + ' — ' + MN.esc(a.address) + '</p>'
      + '<div class="address-actions">'
      + (a.is_default
        ? '<span class="muted-note">العنوان الافتراضي</span>'
        : '<button type="button" class="text-link" data-default="' + MN.esc(a.id) + '">تعيين كافتراضي</button>')
      + '<button type="button" class="text-link" data-edit="' + MN.esc(a.id) + '">تعديل</button>'
      + '<button type="button" class="text-link danger-link" data-delete="' + MN.esc(a.id) + '">حذف العنوان</button>'
      + '</div></article>';
  }
  const load = async () => {
    const [pr, ar] = await Promise.all([
      MN.req('/api/profile').then(r => r.data).catch(() => ({ ok: false })),
      MN.req('/api/addresses').then(r => r.data).catch(() => ({ ok: false }))
    ]);
    if (pr.ok && pr.profile) {
      $('customerName').value = pr.profile.customer_name || '';
      $('profilePhone').value = pr.profile.phone || '';
      $('accountId').value = pr.profile.id || '';
      if (!$('addressName').value) $('addressName').value = pr.profile.customer_name || '';
      if (!$('addressPhone').value) $('addressPhone').value = pr.profile.phone || '';
    }
    const list = ar.addresses || [];
    $('addressList').innerHTML = list.length
      ? list.map(addressCard).join('')
      : '<p class="muted-note">لم تحفظ أي عنوان بعد.</p>';
    $('addressList').querySelectorAll('[data-default]').forEach(b => b.onclick = async () => {
      const r = await MN.req('/api/addresses/' + encodeURIComponent(b.dataset.default), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_default: true })
      });
      if (r.data.ok) load(); else MN.toast('تعذر تحديث العنوان', true);
    });
    $('addressList').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
      const a = list.find(x => String(x.id) === String(b.dataset.edit));
      if (!a) return;
      editingAddressId = String(a.id);
      $('addressLabel').value = a.label || '';
      $('addressName').value = a.customer_name || '';
      $('addressPhone').value = a.phone || '';
      $('addressGov').value = a.governorate || '';
      $('addressText').value = a.address || '';
      $('addressDefault').checked = !!a.is_default;
      $('addressText').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('addressLabel').focus();
      MN.toast('وضع التعديل: عدّل الحقول ثم احفظ');
    });
    $('addressList').querySelectorAll('[data-delete]').forEach(b => b.onclick = async () => {
      if (!confirm('هل تريد حذف هذا العنوان؟')) return;
      const r = await MN.req('/api/addresses/' + encodeURIComponent(b.dataset.delete), { method: 'DELETE' });
      if (r.data.ok) { MN.toast('تم حذف العنوان'); if (editingAddressId === b.dataset.delete) resetAddressForm(); load(); }
      else MN.toast('تعذر حذف العنوان', true);
    });
  };

  function resetAddressForm() {
    editingAddressId = null;
    $('addressForm').reset();
    $('addressLabel').value = 'المنزل';
    $('addressMsg').textContent = '';
  }

  $('profileForm').onsubmit = async e => {
    e.preventDefault();
    const btn = $('profileSaveBtn');
    btn.disabled = true;
    try {
      const r = await MN.req('/api/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_name: $('customerName').value, phone: $('profilePhone').value })
      });
      const d = r.data;
      $('profileMsg').textContent = d.ok ? 'تم حفظ بياناتك.' : (d.error === 'BAD_PHONE' ? 'رقم الهاتف غير صحيح.' : 'راجع الاسم المدخل.');
      $('profileMsg').className = d.ok ? 'success-text' : 'error-text';
    } catch (err) {
      $('profileMsg').textContent = 'تعذر الاتصال بالخادم.';
      $('profileMsg').className = 'error-text';
    } finally { btn.disabled = false; }
  };
  $('passwordForm').onsubmit = async e => {
    e.preventDefault();
    const msg = $('passwordMsg');
    if ($('newPass').value !== $('newPass2').value) {
      msg.textContent = 'كلمتا المرور غير متطابقتين.'; msg.className = 'error-text'; return;
    }
    const btn = $('passwordSaveBtn');
    btn.disabled = true;
    try {
      const r = await MN.req('/api/password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_password: $('currentPass').value, new_password: $('newPass').value })
      });
      const d = r.data;
      if (d.ok) {
        msg.textContent = 'تم تغيير كلمة المرور بنجاح.';
        msg.className = 'success-text';
        $('currentPass').value = ''; $('newPass').value = ''; $('newPass2').value = '';
      } else {
        const errs = { BAD_CREDENTIALS: 'كلمة المرور الحالية غير صحيحة.', WEAK_PASSWORD: 'كلمة المرور ضعيفة — 12 حرفًا على الأقل.', RATE_LIMIT: 'محاولات كثيرة — انتظر قليلًا.', UNAUTHORIZED: 'انتهت جلستك — سجّل الدخول مرة أخرى.' };
        msg.textContent = errs[d.error] || 'تعذر تغيير كلمة المرور.';
        msg.className = 'error-text';
        if (d.error === 'UNAUTHORIZED') setTimeout(() => { location.href = '/login.html?return=' + encodeURIComponent('/profile.html'); }, 900);
      }
    } catch (err) { msg.textContent = 'تعذر الاتصال بالخادم.'; msg.className = 'error-text'; }
    finally { btn.disabled = false; }
  };

  $('addressForm').onsubmit = async e => {
    e.preventDefault();
    const payload = {
      label: $('addressLabel').value,
      customer_name: $('addressName').value,
      phone: $('addressPhone').value,
      governorate: $('addressGov').value,
      address: $('addressText').value
    };
    const editing = editingAddressId;
    try {
      let r;
      if (editing) {
        r = await MN.req('/api/addresses/' + encodeURIComponent(editing), {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        });
        if (r.data.ok && $('addressDefault').checked) {
          r = await MN.req('/api/addresses/' + encodeURIComponent(editing), {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_default: true })
          });
        }
      } else {
        payload.is_default = $('addressDefault').checked;
        r = await MN.req('/api/addresses', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        });
      }
      const d = r.data;
      $('addressMsg').textContent = d.ok
        ? (editing ? 'تم تحديث العنوان.' : 'تم حفظ العنوان.')
        : (d.error === 'ADDRESS_LIMIT' ? 'يمكنك حفظ 10 عناوين كحد أقصى.' : 'راجع بيانات العنوان ورقم الهاتف.');
      $('addressMsg').className = d.ok ? 'success-text' : 'error-text';
      if (d.ok) { resetAddressForm(); load(); }
    } catch (err) {
      $('addressMsg').textContent = 'تعذر الاتصال بالخادم.';
      $('addressMsg').className = 'error-text';
    }
  };

  await load();
})();
