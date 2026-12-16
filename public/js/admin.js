/* ============================================================
   MAISON NOIR — Admin dashboard (standalone; does not load maison.js)
   Every action maps to a real /api/admin/* contract. No fake controls.
   ============================================================ */
const $ = id => document.getElementById(id);
const money = n => (Number(n) || 0).toLocaleString('ar-EG') + ' ج.م';
const dt = ms => { const d = new Date(Number(ms)); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }); };
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STATUS_LABEL = { pending: 'تم الطلب', confirmed: 'تم الطلب', processing: 'تم الطلب', shipped: 'تم الشحن', out_for_delivery: 'خرج للتوصيل', delivered: 'تم التسليم', returned: 'مرتجع', cancelled: 'ملغي' };
const ORDER_STATION = { pending: 'ordered', confirmed: 'ordered', processing: 'ordered', shipped: 'shipped', out_for_delivery: 'out_for_delivery', delivered: 'delivered', returned: 'returned', cancelled: 'cancelled' };
const ORDER_STATIONS = [['ordered','تم الطلب'],['shipped','تم الشحن'],['out_for_delivery','خرج للتوصيل'],['delivered','تم التسليم'],['returned','مرتجع'],['cancelled','ملغي']];

let ME = null;

async function api(path, opts) {
  try {
    const res = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
    let data = null;
    try { data = await res.json(); } catch (e) {}
    return { ok: res.ok, status: res.status, data, networkError: false };
  } catch (e) {
    return { ok: false, status: 0, data: { ok: false, error: 'NETWORK_ERROR' }, networkError: true };
  }
}
function toast(msg, err) {
  let el = document.getElementById('adminToast');
  if (!el) { el = document.createElement('div'); el.id = 'adminToast'; el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.textContent = msg; el.classList.toggle('err', !!err); el.classList.add('on');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 3800);
}
function imgFallback(img) {
  img.onerror = null;
  img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect fill="#ece6d8" width="48" height="48" rx="10"/><text x="50%" y="50%" font-size="24" text-anchor="middle" dominant-baseline="middle">🛍️</text></svg>');
}
document.addEventListener('error', e => {
  const t = e.target;
  if (!t || t.tagName !== 'IMG') return;
  if (t.classList.contains('thumb')) imgFallback(t);
  else if (t.closest && t.closest('.img-item')) t.style.opacity = '.25';
}, true);

/* ---------- Theme (light/dark, remembered locally) ---------- */
(function initAdminTheme() {
  const KEY = 'maison-admin-theme';
  const root = document.documentElement;
  function applyTheme(theme) {
    const dark = theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = dark ? 'dark' : 'light';
    const btn = document.getElementById('themeToggle');
    if (btn) {
      const icon = btn.querySelector('.theme-toggle-icon');
      const label = btn.querySelector('.theme-toggle-label');
      if (icon) icon.textContent = dark ? '☀' : '☾';
      if (label) label.textContent = dark ? 'الوضع الفاتح' : 'الوضع الداكن';
      btn.setAttribute('aria-pressed', String(dark));
      btn.setAttribute('aria-label', dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن');
      btn.title = dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن';
    }
  }
  let saved = 'light';
  try { const v = localStorage.getItem(KEY); if (v === 'dark' || v === 'light') saved = v; } catch (e) {}
  applyTheme(saved);
  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest ? e.target.closest('#themeToggle') : null;
    if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(KEY, next); } catch (err) {}
  }, true);
})();
/* ---------- Overview: GET /api/admin/stats ---------- */
async function loadOverview() {
  const { ok, data } = await api('/api/admin/stats');
  if (!ok || !data || !data.ok) return;
  $('statCards').innerHTML = [
    ['قيمة الطلبات المسلّمة', money(data.revenue)],
    ['إيراد الطلبات المسلّمة', money(data.delivered_revenue)],
    ['طلبات قيد التنفيذ', data.pending_orders],
    ['الطلبات الملغاة', data.cancelled_orders],
    ['متوسط الطلب المسلّم', money(data.average_order)],
    ['طلبات آخر 30 يوم', data.last30_orders],
    ['إيراد آخر 30 يوم', money(data.last30_revenue)],
    ['عدد العملاء', data.users_count],
    ['المنتجات المفعّلة', data.products_count]
  ].map(([l, v]) => '<div class="card"><div class="v">' + esc(v) + '</div><div class="l">' + esc(l) + '</div></div>').join('');

  $('topTable').querySelector('tbody').innerHTML = (data.top_products || []).map(p =>
    '<tr><td>' + esc(p.name || '—') + (p.color ? ' <span class="mut">— ' + esc(p.color) + '</span>' : '') + '</td><td>' + esc(p.qty) + '</td><td>' + money(p.revenue) + '</td></tr>'
  ).join('') || '<tr><td colspan="3" class="empty">لا توجد طلبات بعد</td></tr>';

  $('statusTable').querySelector('tbody').innerHTML = (data.by_status || []).map(s =>
    '<tr><td><span class="badge st-' + esc(s.status) + '">' + esc(STATUS_LABEL[s.status] || s.status) + '</span></td><td>' + esc(s.n) + '</td></tr>'
  ).join('') || '<tr><td colspan="2" class="empty">لا توجد طلبات بعد</td></tr>';

  const daily = data.daily || [];
  const chart = $('dailyChart');
  if (chart) {
    if (!daily.length) chart.innerHTML = '<div class="empty">لا بيانات بعد</div>';
    else {
      const maxR = Math.max(1, ...daily.map(d => +d.revenue || 0));
      chart.innerHTML = daily.map(d => {
        const h = Math.max(8, Math.round((+d.revenue || 0) / maxR * 120));
        return '<div class="bar-col"><div class="bar" style="height:' + h + 'px" title="' + esc(money(d.revenue)) + ' / ' + esc(d.orders) + ' طلب"></div><div class="bar-lbl">' + esc((d.day || '').slice(5)) + '</div></div>';
      }).join('');
    }
  }
  const lowBody = $('lowStockTable') && $('lowStockTable').querySelector('tbody');
  if (lowBody) {
    const low = data.low_stock || [];
    lowBody.innerHTML = low.length
      ? low.map(p => '<tr><td>' + esc(p.name_ar) + (p.color_name ? ' <span class="mut">— ' + esc(p.color_name) + '</span>' : '') + '</td><td><strong style="color:var(--err)">' + esc(p.stock) + '</strong></td></tr>').join('')
      : '<tr><td colspan="2" class="empty">كل المنتجات مخزونها كويس</td></tr>';
  }
}

/* ---------- Orders: GET /api/admin/orders, GET|POST /api/admin/orders/:id ---------- */
let ordersPage = 1, ordersCache = [];
async function loadOrders() {
  const status = $('orderStatusFilter').value, q = ($('orderSearch').value || '').trim();
  const qs = new URLSearchParams({ page: String(ordersPage) });
  if (status) qs.set('status', status);
  if (q) qs.set('q', q);
  const body = $('ordersBody');
  const { ok, data } = await api('/api/admin/orders?' + qs.toString());
  if (!ok || !data || !data.ok) { body.innerHTML = '<tr><td colspan="7" class="empty">تعذر تحميل الطلبات. حاول مرة أخرى.</td></tr>'; return; }
  ordersCache = data.orders || [];
  $('ordersMeta').textContent = data.total + ' طلب · صفحة ' + data.page + ' من ' + data.pages;
  $('ordersPrev').disabled = data.page <= 1;
  $('ordersNext').disabled = data.page >= data.pages;
  if (!ordersCache.length) { body.innerHTML = '<tr><td colspan="7" class="empty">لا توجد طلبات مطابقة للبحث.</td></tr>'; return; }
  body.innerHTML = ordersCache.map(o => {
    const currentStation = ORDER_STATION[o.status] || o.status;
    const opts = ORDER_STATIONS.map(([st, label]) =>
      '<option value="' + esc(st) + '" ' + (st === currentStation ? 'selected' : '') + '>' + esc(label) + '</option>').join('');
    return '<tr data-id="' + esc(o.id) + '"><td>#' + esc(o.id) + '</td>'
      + '<td>' + esc(o.customer_name) + '<div class="mut">' + esc(o.user_id || 'طلب كضيف') + '</div></td>'
      + '<td dir="ltr">' + esc(o.phone) + '</td><td>' + money(o.total) + '</td>'
      + '<td><select class="st" data-id="' + esc(o.id) + '" aria-label="حالة الطلب">' + opts + '</select></td>'
      + '<td class="mut">' + esc(dt(o.created_at)) + '</td>'
      + '<td><button class="btn btn-outline btn-sm details-btn" data-id="' + esc(o.id) + '" type="button">التفاصيل</button></td></tr>';
  }).join('');
  body.querySelectorAll('select.st').forEach(sel => sel.onchange = async () => {
    const id = sel.dataset.id, chosen = sel.value;
    sel.disabled = true;
    const r = await api('/api/admin/orders/' + encodeURIComponent(id), { method: 'POST', body: JSON.stringify({ status: chosen }) });
    sel.disabled = false;
    if (!r.ok || !r.data || !r.data.ok) {
      alert(r.data && r.data.error === 'INSUFFICIENT_STOCK' ? 'لا يمكن إعادة تفعيل الطلب لأن كمية أحد المنتجات غير متوفرة في المخزون.' : (r.data && r.data.error === 'ORDER_TERMINAL' ? 'لا يمكن تغيير حالة الطلب بعد إغلاقه كمرتجع أو ملغي.' : (r.data && r.data.error === 'INVALID_TRANSITION' ? 'لا يمكن الرجوع لمرحلة سابقة في تتبع الطلب.' : 'تعذر تحديث حالة الطلب.')));
      await loadOrders();
    } else { toast('تم تحديث حالة الطلب'); await loadOrders(); }
  });
  body.querySelectorAll('.details-btn').forEach(btn => btn.onclick = () => toggleOrderDetails(btn, body));
}
async function toggleOrderDetails(btn, body) {
  const id = btn.dataset.id;
  const old = body.querySelector('tr.details-row[data-for="' + id + '"]');
  if (old) { old.remove(); return; }
  body.querySelectorAll('.details-row').forEach(x => x.remove());
  const r = await api('/api/admin/orders/' + encodeURIComponent(id));
  if (!r.ok || !r.data || !r.data.ok) { toast('تعذر تحميل تفاصيل الطلب', true); return; }
  const d = r.data, o = d.order || {};
  const tr = document.createElement('tr');
  tr.className = 'details-row'; tr.dataset.for = id;
  const items = (d.items || []).map(it =>
    esc(it.name) + ' ' + [esc(it.color), esc(it.size)].filter(Boolean).join(' · ') + ' × ' + esc(it.qty) + ' = ' + money(it.price * it.qty)).join('<br>');
  const hist = (d.history || []).map(h =>
    '<div>' + esc(STATUS_LABEL[h.new_status] || h.new_status) + ' — ' + esc(dt(h.created_at)) + (h.note ? ' <span class="h-note">(' + esc(h.note) + ')</span>' : '') + '</div>').join('') || 'لا يوجد سجل سابق';
  const etaVal = o.estimated_delivery ? String(o.estimated_delivery).slice(0, 10) : '';
  tr.innerHTML = '<td colspan="7"><div class="details-box"><dl class="kv">'
    + '<dt>العميل</dt><dd>' + esc(o.customer_name || '') + '</dd>'
    + '<dt>الهاتف</dt><dd dir="ltr" style="text-align:right">' + esc(o.phone || '') + '</dd>'
    + '<dt>العنوان</dt><dd>' + esc(o.address || '') + '</dd>'
    + '<dt>المحافظة</dt><dd>' + esc(o.governorate || '') + '</dd>'
    + '<dt>كود التتبع</dt><dd dir="ltr" style="text-align:right">' + esc(o.tracking_code || '—') + '</dd>'
    + '<dt>المجموع الفرعي</dt><dd>' + money(o.subtotal) + '</dd>'
    + '<dt>الشحن</dt><dd>' + money(o.shipping) + '</dd>'
    + '<dt>الإجمالي</dt><dd><b>' + money(o.total) + '</b></dd>'
    + '<dt>التاريخ</dt><dd>' + esc(dt(o.created_at)) + '</dd></dl>'
    + '<div style="margin-top:12px"><b>الأصناف:</b><br>' + (items || '—') + '</div>'
    + '<h3 style="margin-top:18px">بيانات الشحن الداخلية</h3><div class="ship-grid">'
    + '<div><label>شركة الشحن</label><input class="ship-company" value="' + esc(o.shipping_company || '') + '"></div>'
    + '<div><label>رقم التتبع / البوليصة</label><input class="ship-track" value="' + esc(o.tracking_number || '') + '"></div>'
    + '<div><label>موعد التسليم المتوقع (YYYY-MM-DD)</label><input class="ship-eta" dir="ltr" placeholder="2026-12-20" value="' + esc(etaVal) + '"></div>'
    + '<div class="full"><label>ملاحظة داخلية (لا تظهر للعميل)</label><textarea class="ship-note" rows="2">' + esc(o.admin_note || '') + '</textarea></div></div>'
    + '<button class="btn btn-gold btn-sm save-shipping" type="button" style="margin-top:10px">حفظ بيانات الشحن</button><div class="msg ship-msg"></div>'
    + '<div class="hist-list"><b>سجل الحالة:</b>' + hist + '</div>'
    + '</div></td>';
  tr.querySelector('.save-shipping').onclick = async () => {
    const payload = {
      shipping_company: tr.querySelector('.ship-company').value,
      tracking_number: tr.querySelector('.ship-track').value,
      estimated_delivery: tr.querySelector('.ship-eta').value.trim(),
      admin_note: tr.querySelector('.ship-note').value
    };
    const z = await api('/api/admin/orders/' + encodeURIComponent(id), { method: 'POST', body: JSON.stringify(payload) });
    const m = tr.querySelector('.ship-msg');
    m.textContent = z.ok && z.data && z.data.ok ? 'تم حفظ بيانات الشحن.' : (z.networkError ? 'تعذر الاتصال بالخادم — لم يُحفظ شيء.' : 'تعذر الحفظ.');
    m.className = 'msg ' + (z.ok ? 'ok' : 'err');
  };
  btn.closest('tr').after(tr);
}

/* ---------- Products: GET|POST /api/admin/products, POST|PUT|DELETE /api/admin/products/:id ---------- */
const LOW_STOCK = 5;
const NEW_GROUP = '__new';
const newKey = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
let productsCache = [];
let editingProductId = null;
let pform = { hasSizes: false, sizes: [], images: [], hexOn: false, baseRow: null, originalGroup: null };

const PRODUCT_ERRORS = {
  INVENTORY_CHANGED_RELOAD: 'المخزون اتغير بسبب طلب جديد؛ حدّث الصفحة وراجع الكميات قبل الحفظ.',
  MISSING_FIELDS: 'لازم تملأ الاسم (عربي/إنجليزي) والفئة.',
  BAD_PRICE: 'السعر لازم يكون رقم أكبر من صفر.',
  DUPLICATE_COLOR: 'اللون ده موجود بالفعل في نفس المنتج. اختار اسم لون مختلف.',
  COLOR_REQUIRED: 'اكتب اسم اللون — المنتج ده معاه ألوان تانية في نفس المجموعة.',
  BAD_SIZE_NAME: 'اسم المقاس فيه رموز غير مسموحة (علامات اقتباس أو \\).',
  BAD_GROUP: 'مفتاح المجموعة غير صالح.',
  BAD_REQUEST: 'البيانات كبيرة أو غير صالحة. قلّل عدد الصور أو الوصف.'
};

function groupsOf(list) {
  const m = new Map();
  list.forEach(p => { if (!m.has(p.group_key)) m.set(p.group_key, []); m.get(p.group_key).push(p); });
  m.forEach(arr => arr.sort((a, b) => (a.sort_order - b.sort_order) || (a.id - b.id)));
  return m;
}
function thumbHtml(p) {
  const img = p.image_url || (p.images && p.images[0]) || '';
  if (img) return '<img class="thumb" loading="lazy" alt="" src="' + esc(img) + '">';
  return '<span class="thumb thumb-e" style="background:' + esc(p.bg_color || '#eee') + '">' + esc(p.emoji || '🛍️') + '</span>';
}
function stockHtml(p) {
  if (p.has_sizes) {
    const chips = Object.entries(p.size_stock).map(([k, v]) => '<span class="sz ' + (v <= 0 ? 'out' : v <= 3 ? 'low' : '') + '">' + esc(k) + ' · ' + esc(v) + '</span>').join('');
    return '<div class="stockcell">' + chips + '</div><div class="stock-total">الإجمالي ' + esc(p.stock) + '</div>';
  }
  return '<span class="stock-num ' + (p.stock <= 0 ? 'out' : p.stock <= LOW_STOCK ? 'low' : '') + '">' + esc(p.stock) + '</span>';
}
function productMatches(p, q, f) {
  if (f === 'active' && !p.active) return false;
  if (f === 'hidden' && p.active) return false;
  if (f === 'low') {
    const low = p.has_sizes ? Object.values(p.size_stock).some(n => n <= 3) : p.stock <= LOW_STOCK;
    if (!low) return false;
  }
  if (q) {
    const hay = [p.name_ar, p.name_en, p.color_name, p.category].join(' ').toLocaleLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}
function productRowHtml(p, inGroup) {
  const color = p.color_name
    ? '<span class="cswatch"><i style="background:' + esc(p.color_hex || '#d1d5db') + '"></i>' + esc(p.color_name) + '</span>'
    : '<span class="cswatch none">—</span>';
  return '<tr class="' + (p.active ? '' : 'mut') + '">'
    + '<td><div class="pcell">' + thumbHtml(p) + '<div class="pname">' + esc(p.name_ar) + '<small>' + esc(p.name_en) + ' · #' + esc(p.id) + '</small></div></div></td>'
    + '<td>' + color + '</td><td>' + esc(p.category) + '</td>'
    + '<td><div class="price-cell"><b>' + money(p.price) + '</b>' + (p.discount ? '<small>خصم ' + esc(p.discount) + '%</small>' : '') + '</div></td>'
    + '<td>' + stockHtml(p) + '</td>'
    + '<td><button class="pstate ' + (p.active ? 'on' : 'off') + '" data-act="toggle" data-id="' + esc(p.id) + '" title="اضغط للتبديل">' + (p.active ? 'ظاهر' : 'مخفي') + '</button></td>'
    + '<td><div class="row-actions">'
    + '<button class="btn btn-outline btn-sm" data-act="edit" data-id="' + esc(p.id) + '" type="button">تعديل</button>'
    + (inGroup ? '' : '<button class="btn btn-outline btn-sm" data-act="addcolor" data-id="' + esc(p.id) + '" type="button" title="يظهر في المتجر كلون إضافي لنفس المنتج">＋ لون</button>')
    + '<button class="btn btn-danger btn-sm" data-act="delete" data-id="' + esc(p.id) + '" type="button">حذف</button>'
    + '</div></td></tr>';
}
function renderProducts() {
  const q = $('productSearch').value.trim().toLocaleLowerCase();
  const f = $('productFilter').value;
  const groups = groupsOf(productsCache);
  let html = '', shown = 0;
  groups.forEach(list => {
    const vis = list.filter(p => productMatches(p, q, f));
    if (!vis.length) return;
    shown += vis.length;
    if (list.length > 1) {
      const total = list.reduce((a, p) => a + p.stock, 0);
      html += '<tr class="grp-row"><td colspan="7"><div class="grp-head">🔗 ' + esc(list[0].name_ar)
        + '<span class="grp-meta">' + list.length + ' ألوان · إجمالي المخزون ' + total + ' · يظهر للعميل كمنتج واحد بخيارات ألوان</span>'
        + '<button class="btn btn-outline btn-sm" data-act="addcolor" data-id="' + esc(list[list.length - 1].id) + '" type="button">＋ لون جديد</button></div></td></tr>';
      vis.forEach(p => { html += productRowHtml(p, true); });
    } else {
      html += productRowHtml(vis[0], false);
    }
  });
  $('productsBody').innerHTML = html || '<tr><td colspan="7" class="empty">' + (productsCache.length ? 'مفيش نتائج مطابقة.' : 'مفيش منتجات. اضغط «منتج جديد» للبداية.') + '</td></tr>';
  $('productsCount').textContent = productsCache.length + ' منتج · ' + [...groups.values()].filter(list => list.some(p => p.active)).length + ' في المتجر';
}
async function loadProducts() {
  const { ok, data } = await api('/api/admin/products');
  if (!ok || !data || !data.ok) { $('productsBody').innerHTML = '<tr><td colspan="7" class="empty">تعذر تحميل المنتجات. جرّب تحديث الصفحة.</td></tr>'; return; }
  productsCache = Array.isArray(data.products) ? data.products : [];
  renderProducts();
}
$('productSearch').addEventListener('input', renderProducts);
$('productFilter').addEventListener('change', renderProducts);
$('productsBody').addEventListener('click', async ev => {
  const btn = ev.target.closest('[data-act]'); if (!btn) return;
  const id = +btn.dataset.id; const p = productsCache.find(x => x.id === id); if (!p) return;
  const act = btn.dataset.act;
  if (act === 'edit') return openProductForm(p);
  if (act === 'addcolor') return openProductForm(null, p);
  if (act === 'toggle') {
    btn.disabled = true;
    const r = await api('/api/admin/products/' + encodeURIComponent(id), { method: 'POST', body: JSON.stringify({ active: p.active ? 0 : 1 }) });
    if (!r.ok) toast('تعذر تغيير الحالة', true);
    return loadProducts();
  }
  if (act === 'delete') {
    const label = p.name_ar + (p.color_name ? ' — ' + p.color_name : '');
    if (!confirm('حذف «' + label + '»؟\nلو المنتج موجود في طلبات سابقة هيتخفى بدل ما يتمسح عشان سجل الطلبات.')) return;
    const r = await api('/api/admin/products/' + encodeURIComponent(id), { method: 'DELETE' });
    if (!r.ok || !r.data || !r.data.ok) toast('تعذر الحذف', true);
    else toast(r.data.hidden ? 'المنتج موجود في طلبات سابقة فاتخفى بدل الحذف.' : 'تم الحذف.');
    loadProducts();
  }
});

function groupOptions(selectedKey, currentId) {
  const groups = groupsOf(productsCache);
  let html = '<option value="' + NEW_GROUP + '">منتج مستقل (بدون ألوان أخرى)</option>';
  groups.forEach((list, key) => {
    const others = list.filter(p => p.id !== currentId);
    if (!others.length) return;
    const label = list[0].name_ar + ' — ' + others.map(p => p.color_name || 'بدون لون').join('، ');
    html += '<option value="' + esc(key) + '"' + (key === selectedKey ? ' selected' : '') + '>ألوان لـ: ' + esc(label) + '</option>';
  });
  return html;
}
function setSizeMode(has) {
  pform.hasSizes = has;
  $('seg-nosize').classList.toggle('on', !has);
  $('seg-sizes').classList.toggle('on', has);
  $('pfNoSize').hidden = has;
  $('pfSizes').hidden = !has;
  if (has && !pform.sizes.length) pform.sizes = [{ k: 'S', v: 0 }, { k: 'M', v: 0 }, { k: 'L', v: 0 }];
  renderSizeRows();
}
function readSizeRows() {
  return [...$('sizeRows').querySelectorAll('.size-row')].map(r => ({
    k: r.querySelector('.sz-k').value.trim(), v: Math.max(0, parseInt(r.querySelector('.sz-v').value, 10) || 0)
  }));
}
function renderSizeRows() {
  const locked = !!editingProductId;
  $('sizeRows').innerHTML = pform.sizes.map((s, i) =>
    '<div class="size-row" data-i="' + i + '"><input class="sz-k" value="' + esc(s.k) + '" maxlength="12" placeholder="المقاس"' + (locked ? ' disabled' : '') + '><input class="sz-v" type="number" min="0" value="' + esc(s.v) + '"' + (locked ? ' disabled' : '') + '><button type="button" class="x" title="حذف المقاس"' + (locked ? ' disabled' : '') + '>✕</button></div>'
  ).join('') || '<div class="mut">لسه مفيش مقاسات. اضغط «＋ مقاس» أو اختار إضافة سريعة.</div>';
  updateSizeTotal();
}
function updateSizeTotal() { $('sizeTotal').textContent = 'إجمالي المخزون: ' + readSizeRows().reduce((a, s) => a + s.v, 0); }
$('seg-nosize').onclick = () => { if (pform.hasSizes) pform.sizes = readSizeRows(); setSizeMode(false); };
$('seg-sizes').onclick = () => setSizeMode(true);
$('addSizeBtn').onclick = () => {
  pform.sizes = readSizeRows(); pform.sizes.push({ k: '', v: 0 }); renderSizeRows();
  const ins = $('sizeRows').querySelectorAll('.sz-k'); if (ins.length) ins[ins.length - 1].focus();
};
$('sizeRows').addEventListener('input', updateSizeTotal);
$('sizeRows').addEventListener('click', ev => {
  const x = ev.target.closest('.x'); if (!x) return;
  pform.sizes = readSizeRows(); pform.sizes.splice(+x.closest('.size-row').dataset.i, 1); renderSizeRows();
});
document.querySelectorAll('.chipbtn[data-preset]').forEach(b => b.onclick = () => {
  const cur = readSizeRows(); const have = new Set(cur.map(s => s.k));
  b.dataset.preset.split(',').forEach(k => { if (!have.has(k)) cur.push({ k, v: 0 }); });
  pform.sizes = cur.filter(s => s.k || s.v); renderSizeRows();
});
function renderImages() {
  $('imgGrid').innerHTML = pform.images.map((u, i) =>
    '<div class="img-item" data-i="' + i + '"><img src="' + esc(u) + '" alt="">'
    + (i === 0 ? '<span class="main-tag">رئيسية</span>' : '')
    + '<div class="ops">' + (i === 0 ? '<span></span>' : '<button type="button" class="star" title="اجعلها الرئيسية">★</button>') + '<button type="button" class="del" title="حذف الصورة">✕</button></div></div>'
  ).join('') || '<div class="img-empty">لسه مفيش صور لهذا اللون. أضف رابطًا أو ارفع صورًا.</div>';
}
$('imgGrid').addEventListener('click', ev => {
  const item = ev.target.closest('.img-item'); if (!item) return;
  const i = +item.dataset.i;
  if (ev.target.closest('.del')) pform.images.splice(i, 1);
  else if (ev.target.closest('.star')) pform.images.unshift(pform.images.splice(i, 1)[0]);
  else return;
  renderImages();
});
$('pf-img-add').onclick = () => {
  const urls = $('pf-img-url').value.split(/[\s,]+/).map(x => x.trim()).filter(x => /^https?:\/\//i.test(x) || x.startsWith('/'));
  if (!urls.length) { $('pf-upload-msg').textContent = 'الصق رابط صورة صحيح (https://…)'; return; }
  urls.forEach(u => { if (!pform.images.includes(u) && pform.images.length < 12) pform.images.push(u); });
  $('pf-img-url').value = ''; $('pf-upload-msg').textContent = ''; renderImages();
};
async function uploadProductImage(file) {
  const msg = $('pf-upload-msg');
  msg.textContent = 'جاري رفع الصورة...';
  const form = new FormData();
  form.append('file', file);
  try {
    const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
    let data = null; try { data = await res.json(); } catch (e) {}
    if (data && data.ok && data.url) {
      if (!pform.images.includes(data.url) && pform.images.length < 12) pform.images.push(data.url);
      msg.textContent = 'تم رفع الصورة.';
      renderImages();
    } else if (data && data.error === 'R2_NOT_CONFIGURED') {
      msg.textContent = 'رفع الصور غير مهيأ على الخادم حاليًا (R2) — استخدم روابط صور خارجية.';
    } else {
      msg.textContent = 'تعذر رفع الصورة (' + ((data && data.error) || res.status) + ').';
    }
  } catch (e) { msg.textContent = 'تعذر رفع الصورة — تحقق من الاتصال.'; }
}
$('pf-file').addEventListener('change', e => {
  const file = e.target.files && e.target.files[0];
  if (file) uploadProductImage(file);
  e.target.value = '';
});
function updatePriceHint() {
  const price = parseInt($('pf-price').value, 10) || 0, d = parseInt($('pf-disc').value, 10) || 0;
  const hint = $('pf-price-hint');
  if (price > 0 && d > 0 && d < 95) hint.textContent = 'سعر المنتج قبل الخصم: ' + money(price) + ' — العميل سيدفع: ' + money(Math.round(price * (100 - d) / 100)) + ' بعد خصم ' + d + '%';
  else hint.textContent = price > 0 ? 'العميل هيشوف: ' + money(price) : '';
}
$('pf-price').addEventListener('input', updatePriceHint);
$('pf-disc').addEventListener('input', updatePriceHint);
$('pf-hex').addEventListener('input', () => { pform.hexOn = true; $('pf-hex').style.opacity = 1; });
$('pf-hex-clear').onclick = () => { pform.hexOn = false; $('pf-hex').style.opacity = .35; };
function openProductForm(p, addTo) {
  editingProductId = p ? p.id : null;
  const src = p || addTo || null;
  pform = { hasSizes: false, sizes: [], images: [], hexOn: false, baseRow: addTo || null, originalGroup: p ? p.group_key : null };
  $('pf-ar').value = src ? src.name_ar : '';
  $('pf-en').value = src ? src.name_en : '';
  $('pf-cat').value = src ? src.category : '';
  $('pf-price').value = src ? src.price : '';
  $('pf-disc').value = src ? src.discount : 0;
  $('pf-emoji').value = src ? src.emoji : '🛍️';
  $('pf-bg').value = src && /^#[0-9a-f]{6}$/i.test(src.bg_color) ? src.bg_color : '#e8e1d8';
  $('pf-desc-ar').value = src ? src.description_ar : '';
  $('pf-desc-en').value = src ? src.description_en : '';
  $('pf-sort').value = p ? p.sort_order : (addTo ? productsCache.filter(x => x.group_key === addTo.group_key).length : 0);
  $('pf-active').checked = p ? !!p.active : true;
  $('pf-color').value = p ? p.color_name : '';
  const hexOk = p && /^#[0-9a-f]{6}$/i.test(p.color_hex || '');
  pform.hexOn = !!hexOk; $('pf-hex').value = hexOk ? p.color_hex : '#c9a35a'; $('pf-hex').style.opacity = hexOk ? 1 : .35;

  const stockEditable = !p;
  $('pf-stock').disabled = !stockEditable;
  const sizeInputsEditable = !p;
  document.querySelectorAll('.seg button').forEach(b => { b.disabled = !sizeInputsEditable; });
  document.querySelectorAll('[data-preset]').forEach(b => { b.disabled = !sizeInputsEditable; });
  $('addSizeBtn').disabled = !sizeInputsEditable;
  $('pfNoSize').style.opacity = stockEditable ? '' : .55;
  $('pf-stock-note').textContent = p
    ? 'تعديل منتج موجود: لا تُحفظ تغيّرات المقاسات أو المخزون من هنا (الخادم يتجاهلها). لتعديل الكميات استخدم تبويب «المخزون».'
    : 'عند إنشاء منتج جديد فقط تُحفظ الكمية هنا. تعديل منتج موجود لا يغيّر المخزون — عدّل الكميات من تبويب «المخزون».';

  if (src && src.has_sizes) {
    pform.sizes = Object.entries(src.size_stock).map(([k, v]) => ({ k, v: p ? v : 0 }));
    $('pf-stock').value = 0;
    setSizeMode(true);
  } else {
    $('pf-stock').value = p ? p.stock : 0;
    setSizeMode(false);
  }
  pform.images = p ? [...new Set([...(p.image_url ? [p.image_url] : []), ...(p.images || [])])] : [];
  renderImages();
  $('pf-img-url').value = ''; $('pf-upload-msg').textContent = '';
  const curKey = addTo ? addTo.group_key : (p ? p.group_key : NEW_GROUP);
  $('pf-group').innerHTML = groupOptions(curKey, p ? p.id : 0);
  $('pf-group').value = [...$('pf-group').options].some(o => o.value === curKey) ? curKey : NEW_GROUP;
  const ctx = $('pfContext'), baseBox = $('pfBaseColorBox');
  baseBox.hidden = true; $('pf-base-color').value = '';
  if (addTo) {
    ctx.hidden = false;
    ctx.innerHTML = '➕ إضافة لون جديد لـ <b>' + esc(addTo.name_ar) + '</b> — هيبقى منتج مستقل في الداشبورد (سعر/مقاسات/مخزون/صور خاصة بيه)، وفي المتجر هيظهر كخيار لون جنب باقي الألوان. تم نسخ البيانات من المنتج الأصلي؛ عدّل اللي يخص اللون ده.';
    if (!addTo.color_name) {
      baseBox.hidden = false;
      $('pfBaseColorLbl').textContent = 'المنتج الأصلي «' + addTo.name_ar + '» ما لهوش اسم لون. اكتب اسم لونه (مثال: أبيض) عشان يتميّز في المتجر:';
    }
  } else if (p) {
    const mates = productsCache.filter(x => x.group_key === p.group_key && x.id !== p.id);
    ctx.hidden = !mates.length;
    if (mates.length) ctx.innerHTML = '🔗 المنتج ده بيظهر في المتجر مع: ' + mates.map(m => '<b>' + esc(m.color_name || 'بدون لون') + '</b>').join('، ');
  } else ctx.hidden = true;
  $('productFormTitle').textContent = p ? 'تعديل: ' + p.name_ar + (p.color_name ? ' — ' + p.color_name : '') : (addTo ? 'لون جديد' : 'منتج جديد');
  $('productMsg').textContent = ''; $('productMsg').className = 'msg';
  updatePriceHint();
  $('productForm').hidden = false;
  $('productForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  setTimeout(() => (addTo ? $('pf-color') : $('pf-ar')).focus({ preventScroll: true }), 250);
}
$('newProductBtn').onclick = () => openProductForm(null);
const closeProductForm = () => { $('productForm').hidden = true; editingProductId = null; };
$('cancelProductBtn').onclick = closeProductForm;
$('cancelProductBtn2').onclick = closeProductForm;
function formError(text) { $('productMsg').textContent = text; $('productMsg').className = 'msg err'; }
$('saveProductBtn').onclick = async () => {
  const btn = $('saveProductBtn');
  const color_name = $('pf-color').value.trim();
  const sizes = pform.hasSizes ? readSizeRows().filter(s => s.k || s.v) : [];
  if (pform.hasSizes) {
    if (sizes.some(s => !s.k)) return formError('اكتب اسم لكل مقاس أو احذف الصف الفارغ.');
    if (sizes.some(s => /["\\]/.test(s.k))) return formError(PRODUCT_ERRORS.BAD_SIZE_NAME);
    const names = sizes.map(s => s.k.toLowerCase());
    if (new Set(names).size !== names.length) return formError('في مقاس متكرر. كل مقاس يظهر مرة واحدة.');
    if (!sizes.length) return formError('أضف مقاسًا واحدًا على الأقل أو اختار «بدون مقاسات».');
  }
  const group = $('pf-group').value;
  let group_key;
  if (group === NEW_GROUP) {
    const wasShared = editingProductId && productsCache.some(x => x.group_key === pform.originalGroup && x.id !== editingProductId);
    group_key = wasShared ? newKey() : (editingProductId ? pform.originalGroup : undefined);
  } else group_key = group;

  const body = {
    name_ar: $('pf-ar').value.trim(), name_en: $('pf-en').value.trim(), category: $('pf-cat').value.trim(),
    price: parseInt($('pf-price').value, 10), discount: parseInt($('pf-disc').value, 10) || 0,
    emoji: $('pf-emoji').value.trim() || '🛍️', bg_color: $('pf-bg').value,
    description_ar: $('pf-desc-ar').value.trim(), description_en: $('pf-desc-en').value.trim(),
    sort_order: parseInt($('pf-sort').value, 10) || 0, active: $('pf-active').checked ? 1 : 0,
    color_name, color_hex: pform.hexOn && color_name ? $('pf-hex').value : '',
    images: pform.images, image_url: pform.images[0] || ''
  };
  if (!editingProductId) {
    body.size_stock = pform.hasSizes ? Object.fromEntries(sizes.map(s => [s.k, s.v])) : {};
    body.stock = pform.hasSizes ? sizes.reduce((a, s) => a + s.v, 0) : Math.max(0, parseInt($('pf-stock').value, 10) || 0);
  }
  if (group_key) body.group_key = group_key;
  if (!body.name_ar || !body.name_en || !body.category) return formError(PRODUCT_ERRORS.MISSING_FIELDS);
  if (!body.price || body.price < 1) return formError(PRODUCT_ERRORS.BAD_PRICE);

  const base = pform.baseRow;
  let baseColor = '';
  if (base && !base.color_name) {
    baseColor = $('pf-base-color').value.trim();
    if (!baseColor) return formError('اكتب اسم لون المنتج الأصلي أولًا.');
    if (!color_name) return formError('اكتب اسم اللون الجديد.');
    if (baseColor.toLowerCase() === color_name.toLowerCase()) return formError('اسم لون المنتج الأصلي لازم يختلف عن اللون الجديد.');
  }
  if (group_key && group !== NEW_GROUP && !color_name) return formError(PRODUCT_ERRORS.COLOR_REQUIRED);

  btn.disabled = true; $('productMsg').className = 'msg'; $('productMsg').textContent = 'جاري الحفظ…';
  try {
    if (baseColor) {
      const rb = await api('/api/admin/products/' + encodeURIComponent(base.id), { method: 'POST', body: JSON.stringify({ color_name: baseColor }) });
      if (!rb.ok || !rb.data || !rb.data.ok) return formError(PRODUCT_ERRORS[rb.data && rb.data.error] || 'تعذر تسمية لون المنتج الأصلي.');
    }
    const path = editingProductId ? '/api/admin/products/' + encodeURIComponent(editingProductId) : '/api/admin/products';
    const { ok, data } = await api(path, { method: 'POST', body: JSON.stringify(body) });
    if (!ok || !data || !data.ok) return formError(PRODUCT_ERRORS[data && data.error] || 'حصل خطأ، جرّب تاني.');
    const wasEdit = !!editingProductId;
    closeProductForm();
    toast(wasEdit ? 'تم حفظ التعديلات ✓' : 'تمت الإضافة ✓');
    await loadProducts();
  } finally { btn.disabled = false; }
};
/* ---------- Coupons: GET|POST /api/admin/coupons, POST|DELETE /api/admin/coupons/:id ---------- */
const dateInputValue = (id, endOfDay = false) => { const v = $(id).value; if (!v) return null; const endSuffix = endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z'; const ms = Date.parse(v + endSuffix); return Number.isFinite(ms) ? ms : null; };
const dateOnly = value => { if (!value) return ''; const d = new Date(Number(value)); if (Number.isNaN(d.getTime())) return ''; return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
async function loadCoupons() {
  const { ok, data } = await api('/api/admin/coupons');
  if (!ok || !data || !data.ok) { $('couponsBody').innerHTML = '<tr><td colspan="8" class="empty">تعذر تحميل الكوبونات</td></tr>'; return; }
  $('couponsBody').innerHTML = (data.coupons || []).map(c => {
    const discount = c.discount_type === 'percent' ? c.discount_value + '%' : money(c.discount_value);
    const uses = c.usage_limit == null ? c.uses_count + ' / ∞' : c.uses_count + ' / ' + c.usage_limit;
    const validity = (c.starts_at ? dateOnly(c.starts_at) : 'فوري') + ' — ' + (c.ends_at ? dateOnly(c.ends_at) : 'بدون انتهاء');
    return '<tr><td><strong style="letter-spacing:1px">' + esc(c.code) + '</strong></td><td>' + esc(discount) + '</td><td>' + money(c.min_order) + '</td><td>' + esc(uses) + '</td><td>' + money(c.total_discount) + '</td><td>' + esc(validity) + '</td>'
      + '<td>' + (c.active ? '<span class="badge st-delivered">مفعّل</span>' : '<span class="badge st-cancelled">متوقف</span>') + '</td>'
      + '<td><div class="row-actions"><button class="btn btn-outline btn-sm coupon-edit" data-id="' + esc(c.id) + '" type="button">تعديل</button>'
      + '<button class="btn btn-outline btn-sm coupon-toggle" data-id="' + esc(c.id) + '" data-active="' + esc(c.active) + '" type="button">' + (c.active ? 'إيقاف' : 'تفعيل') + '</button>'
      + (+c.uses_count === 0 ? '<button class="btn btn-danger btn-sm coupon-delete" data-id="' + esc(c.id) + '" type="button">حذف</button>' : '')
      + '</div></td></tr>';
  }).join('') || '<tr><td colspan="8" class="empty">لسه مفيش كوبونات. أنشئ أول كوبون من النموذج بالأعلى.</td></tr>';
  $('couponsBody').querySelectorAll('.coupon-edit').forEach(b => b.onclick = () => {
    const c = (data.coupons || []).find(x => String(x.id) === b.dataset.id);
    if (!c) return;
    editingCouponId = c.id;
    $('cp-code').value = c.code; $('cp-type').value = c.discount_type; $('cp-value').value = c.discount_value;
    $('cp-min').value = c.min_order; $('cp-max').value = c.max_discount ?? ''; $('cp-limit').value = c.usage_limit ?? '';
    $('cp-user-limit').value = c.per_user_limit || 1; $('cp-start').value = dateOnly(c.starts_at); $('cp-end').value = dateOnly(c.ends_at);
    $('createCoupon').textContent = 'حفظ تعديل الكوبون'; $('cancelCouponEdit').hidden = false;
    $('couponMsg').textContent = 'تعديل الكوبون: ' + c.code;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('couponsBody').querySelectorAll('.coupon-toggle').forEach(b => b.onclick = async () => {
    const r = await api('/api/admin/coupons/' + encodeURIComponent(b.dataset.id), { method: 'POST', body: JSON.stringify({ active: b.dataset.active !== '1' }) });
    if (!r.ok) alert('تعذر تحديث الكوبون');
    loadCoupons();
  });
  $('couponsBody').querySelectorAll('.coupon-delete').forEach(b => b.onclick = async () => {
    if (!confirm('حذف الكوبون نهائيًا؟')) return;
    const r = await api('/api/admin/coupons/' + encodeURIComponent(b.dataset.id), { method: 'DELETE' });
    if (!r.ok) alert(r.data && r.data.error === 'COUPON_USED_DISABLE_INSTEAD' ? 'الكوبون مستخدم — أوقفه بدل حذفه.' : 'تعذر حذف الكوبون');
    loadCoupons();
  });
}
let editingCouponId = null;
function resetCouponEditor() {
  editingCouponId = null;
  $('cp-code').value = ''; $('cp-value').value = 15; $('cp-min').value = 0; $('cp-max').value = '';
  $('cp-limit').value = ''; $('cp-user-limit').value = 1; $('cp-start').value = ''; $('cp-end').value = '';
  $('createCoupon').textContent = 'إنشاء الكوبون'; $('cancelCouponEdit').hidden = true; $('couponMsg').textContent = '';
}
$('cancelCouponEdit').onclick = resetCouponEditor;
$('createCoupon').onclick = async () => {
  const msg = $('couponMsg'), code = $('cp-code').value.trim().toUpperCase();
  const body = {
    code, discount_type: $('cp-type').value, discount_value: +$('cp-value').value, min_order: +$('cp-min').value || 0,
    max_discount: $('cp-max').value || null, usage_limit: $('cp-limit').value || null,
    per_user_limit: +$('cp-user-limit').value || 1, starts_at: dateInputValue('cp-start'), ends_at: dateInputValue('cp-end', true)
  };
  if (!body.code || !body.discount_value) { msg.className = 'msg err'; msg.textContent = 'اكتب كود وقيمة خصم صحيحة.'; return; }
  const path = editingCouponId ? '/api/admin/coupons/' + encodeURIComponent(editingCouponId) : '/api/admin/coupons';
  const r = await api(path, { method: 'POST', body: JSON.stringify(body) });
  if (!r.ok || !r.data || !r.data.ok) {
    const errors = { CODE_EXISTS: 'الكود ده مستخدم بالفعل.', INVALID_CODE: 'الكود من 3 إلى 32 حرفًا/رقمًا بدون مسافات.', INVALID_VALUE: 'قيمة الخصم غير صحيحة.', INVALID_DATES: 'راجع تاريخ البداية والنهاية.', INVALID_DATA: 'راجع بيانات الكوبون.' };
    msg.className = 'msg err'; msg.textContent = errors[r.data && r.data.error] || 'حصل خطأ أثناء حفظ الكوبون.'; return;
  }
  msg.className = 'msg ok'; msg.textContent = editingCouponId ? 'تم تحديث الكوبون بنجاح.' : 'تم إنشاء الكوبون بنجاح.';
  resetCouponEditor(); loadCoupons();
};
$('refreshCoupons').onclick = loadCoupons;
/* ---------- Users: GET /api/admin/users, GET /api/admin/customers/:id, POST|PATCH|DELETE /api/admin/users/:id ---------- */
let usersPage = 1, usersCache = [];
async function loadUsers() {
  const q = ($('userSearch').value || '').trim();
  const qs = new URLSearchParams({ page: String(usersPage) });
  if (q) qs.set('q', q);
  const { ok, data } = await api('/api/admin/users?' + qs.toString());
  if (!ok || !data || !data.ok) { $('usersBody').innerHTML = '<tr><td colspan="7" class="empty">تعذر تحميل العملاء.</td></tr>'; return; }
  usersCache = data.users || [];
  $('usersMeta').textContent = data.total + ' حساب · صفحة ' + data.page + ' من ' + data.pages;
  $('usersPrev').disabled = data.page <= 1;
  $('usersNext').disabled = data.page >= data.pages;
  $('usersBody').innerHTML = usersCache.map(u => {
    const isMe = ME && String(ME.id) === String(u.id);
    return '<tr><td><strong>' + esc(u.customer_name || 'عميل بدون اسم') + '</strong><div class="mut">' + esc(u.id) + (isMe ? ' (أنت)' : '') + '</div></td>'
      + '<td dir="ltr">' + esc(u.phone || '—') + '</td><td class="mut">' + esc(dt(u.created_at)) + '</td>'
      + '<td>' + esc(u.orders_count) + '</td><td>' + money(u.total_spent) + '</td>'
      + '<td>' + (u.is_admin ? '<span class="badge st-delivered">أدمن</span>' : (u.disabled ? '<span class="badge st-cancelled">موقوف</span>' : 'عميل')) + '</td>'
      + '<td><div class="row-actions">'
      + '<button class="btn btn-outline btn-sm customer-details" data-id="' + esc(u.id) + '" type="button">الملف</button>'
      + '<button class="btn btn-outline btn-sm toggle-disabled" data-id="' + esc(u.id) + '" data-disabled="' + (u.disabled ? 1 : 0) + '" ' + (u.is_admin ? 'disabled' : '') + ' type="button">' + (u.disabled ? 'استعادة' : 'إيقاف') + '</button>'
      + '<button class="btn btn-outline btn-sm toggle-admin" data-id="' + esc(u.id) + '" data-cur="' + (u.is_admin ? 1 : 0) + '" ' + (isMe && u.is_admin ? 'disabled' : '') + ' type="button">' + (u.is_admin ? 'إلغاء الأدمن' : 'تعيين أدمن') + '</button>'
      + '<button class="btn btn-danger btn-sm del-user" data-id="' + esc(u.id) + '" ' + (isMe ? 'disabled' : '') + ' type="button">حذف</button>'
      + '</div></td></tr>';
  }).join('') || '<tr><td colspan="7" class="empty">لا يوجد عملاء مطابقون.</td></tr>';
  bindUserActions();
}
function bindUserActions() {
  $('usersBody').querySelectorAll('.customer-details').forEach(b => b.onclick = async () => {
    const r = await api('/api/admin/customers/' + encodeURIComponent(b.dataset.id));
    if (!r.ok || !r.data || !r.data.ok) { toast('تعذر تحميل ملف العميل', true); return; }
    const d = r.data;
    const ord = (d.orders || []).map(o => '#' + o.id + ' · ' + money(o.total) + ' · ' + (STATUS_LABEL[o.status] || o.status) + ' · ' + dt(o.created_at)).join('\n') || 'لا توجد طلبات';
    const addr = (d.addresses || []).map(a => a.label + ': ' + a.address + ' — ' + a.phone).join('\n') || 'لا توجد عناوين محفوظة';
    const ban = d.user.comment_banned_until && Number(d.user.comment_banned_until) > Date.now()
      ? '\nحظر تعليق نشط حتى: ' + dt(d.user.comment_banned_until) : '';
    alert('العميل: ' + (d.user.customer_name || '—') + '\nالهاتف: ' + (d.user.phone || '—') + '\nتاريخ التسجيل: ' + dt(d.user.created_at) + ban + '\n\nالعناوين:\n' + addr + '\n\nآخر الطلبات:\n' + ord);
  });
  $('usersBody').querySelectorAll('.toggle-disabled').forEach(btn => btn.onclick = async () => {
    const next = btn.dataset.disabled === '1' ? 0 : 1;
    if (!confirm(next ? 'إيقاف هذا الحساب؟' : 'استعادة هذا الحساب؟')) return;
    const r = await api('/api/admin/users/' + encodeURIComponent(btn.dataset.id), { method: 'PATCH', body: JSON.stringify({ disabled: next }) });
    if (!r.ok || !r.data || !r.data.ok) { alert((r.data && r.data.error) || 'تعذر تحديث الحساب'); return; }
    toast(next ? 'تم إيقاف الحساب' : 'تمت استعادة الحساب'); loadUsers();
  });
  $('usersBody').querySelectorAll('.toggle-admin').forEach(btn => btn.onclick = async () => {
    const next = btn.dataset.cur === '1' ? 0 : 1;
    if (!confirm(next ? 'تعيين هذا الحساب كأدمن؟' : 'إلغاء صلاحية الأدمن؟')) return;
    const r = await api('/api/admin/users/' + encodeURIComponent(btn.dataset.id), { method: 'POST', body: JSON.stringify({ is_admin: next }) });
    if (!r.ok || !r.data || !r.data.ok) { alert((r.data && r.data.error) === 'CANNOT_REMOVE_LAST_ADMIN' ? 'لا يمكن إزالة صلاحية آخر أدمن.' : ((r.data && r.data.error) || 'حدث خطأ')); return; }
    toast('تم تحديث الصلاحيات'); loadUsers();
  });
  $('usersBody').querySelectorAll('.del-user').forEach(btn => btn.onclick = async () => {
    if (!confirm('حذف الحساب؟ لا يمكن التراجع عن هذه العملية.')) return;
    const r = await api('/api/admin/users/' + encodeURIComponent(btn.dataset.id), { method: 'DELETE' });
    if (!r.ok || !r.data || !r.data.ok) { alert((r.data && r.data.error) === 'CANNOT_DELETE_LAST_ADMIN' ? 'لا يمكن حذف آخر أدمن.' : ((r.data && r.data.error) || 'تعذر الحذف')); return; }
    loadUsers();
  });
}
/* ---------- CSV export helpers ---------- */
async function exportCSV(filename, rows) {
  if (!rows || !rows.length) { toast('لا توجد بيانات للتصدير', true); return; }
  const safe = v => {
    let value = String(v ?? '');
    // Prevent spreadsheet formula injection without changing ordinary negative numbers.
    if (/^[\\s\\u0000-\\u001f]*[=+@]/.test(value) || /^\\s*-/.test(value) && !/^\\s*-?\\d+(?:[.,]\\d+)?\\s*$/.test(value)) value = "'" + value;
    return '"' + value.replace(/"/g, '""') + '"';
  };
  const cols = Object.keys(rows[0]);
  const csv = [cols.map(safe).join(','), ...rows.map(r => cols.map(k => safe(r[k])).join(','))].join('\\r\\n');
  // UTF-8 BOM + CRLF: Arabic opens correctly in Excel and common spreadsheet apps.
  const blob = new Blob(['\\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });

  // iOS and many Android browsers offer a native Save/Share sheet for generated files.
  try {
    if (typeof File !== 'undefined' && navigator.share && navigator.canShare) {
      const file = new File([blob], filename, { type: 'text/csv;charset=utf-8;' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return;
      }
    }
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    // Fall through to a regular browser download.
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();

  // Keep the object URL alive long enough for mobile browsers to finish the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function fetchAllPages(path) {
  let page = 1, pages = 1; const all = [];
  do {
    const sep = path.includes('?') ? '&' : '?';
    const r = await api(path + sep + 'page=' + page);
    if (!r.ok || !r.data || !r.data.ok) throw new Error('تعذر تحميل البيانات');
    const arr = r.data.orders || r.data.users || r.data.reviews || [];
    all.push(...arr);
    pages = Number(r.data.pages || 1); page++;
  } while (page <= pages && page <= 100);
  return all;
}

/* Export the complete order record, including every line item and status-history entry. */
async function exportAllOrdersCSV(useCurrentFilters) {
  const qs = new URLSearchParams();
  if (useCurrentFilters) {
    const status = $('orderStatusFilter')?.value || '';
    const query = ($('orderSearch')?.value || '').trim();
    if (status) qs.set('status', status);
    if (query) qs.set('q', query);
  }
  const response = await api('/api/admin/orders-export' + (qs.toString() ? '?' + qs.toString() : ''));
  if (!response.ok || !response.data || !response.data.ok) {
    throw new Error('تعذر تجهيز ملف الطلبات للتصدير');
  }

  const data = response.data;
  const itemsByOrder = new Map();
  const historyByOrder = new Map();
  (data.items || []).forEach(item => {
    const key = String(item.order_id);
    if (!itemsByOrder.has(key)) itemsByOrder.set(key, []);
    itemsByOrder.get(key).push(item);
  });
  (data.history || []).forEach(entry => {
    const key = String(entry.order_id);
    if (!historyByOrder.has(key)) historyByOrder.set(key, []);
    historyByOrder.get(key).push(entry);
  });

  const columns = {
    'رقم الطلب': 'order_id',
    'معرّف حساب العميل': 'user_id',
    'اسم العميل': 'customer_name',
    'رقم الهاتف': 'phone',
    'العنوان بالتفصيل': 'address',
    'المحافظة': 'governorate',
    'المجموع قبل الخصم والشحن': 'subtotal',
    'قيمة الخصم': 'discount_amount',
    'كود الخصم': 'coupon_code',
    'معرّف الكوبون': 'coupon_id',
    'قيمة الشحن': 'shipping',
    'الإجمالي النهائي': 'total',
    'حالة الطلب': 'status',
    'ملاحظات العميل': 'customer_notes',
    'شركة الشحن': 'shipping_company',
    'رقم التتبع / البوليصة': 'tracking_number',
    'كود تتبع الطلب': 'tracking_code',
    'موعد التسليم المتوقع': 'estimated_delivery',
    'ملاحظات الإدارة الداخلية': 'admin_note',
    'تمت إعادة المخزون': 'stock_restored_at',
    'تاريخ إنشاء الطلب': 'created_at',
    'رقم الصنف داخل الطلب': 'item_id',
    'معرّف المنتج': 'product_id',
    'اسم المنتج': 'item_name',
    'لون المنتج': 'item_color',
    'مقاس المنتج': 'item_size',
    'سعر الوحدة': 'item_price',
    'الكمية': 'item_qty',
    'إجمالي الصنف': 'item_total',
    'سجل تغييرات الحالة': 'status_history'
  };

  const rows = [];
  (data.orders || []).forEach(order => {
    const orderItems = itemsByOrder.get(String(order.id)) || [];
    const history = historyByOrder.get(String(order.id)) || [];
    const historyText = history.map(h => {
      const oldLabel = STATUS_LABEL[h.old_status] || h.old_status || '—';
      const newLabel = STATUS_LABEL[h.new_status] || h.new_status || '—';
      return [dt(h.created_at), oldLabel + ' ← ' + newLabel, h.note || ''].filter(Boolean).join(' | ');
    }).join(' ؛ ');

    // Keep orders with no items in the export too.
    const lines = orderItems.length ? orderItems : [null];
    lines.forEach(item => {
      const row = {
        order_id: order.id,
        user_id: order.user_id,
        customer_name: order.customer_name,
        phone: order.phone,
        address: order.address,
        governorate: order.governorate,
        subtotal: order.subtotal,
        discount_amount: order.discount_amount,
        coupon_code: order.coupon_code,
        coupon_id: order.coupon_id,
        shipping: order.shipping,
        total: order.total,
        status: STATUS_LABEL[order.status] || order.status,
        customer_notes: order.notes,
        shipping_company: order.shipping_company,
        tracking_number: order.tracking_number,
        tracking_code: order.tracking_code,
        estimated_delivery: order.estimated_delivery,
        admin_note: order.admin_note,
        stock_restored_at: order.stock_restored_at,
        created_at: dt(order.created_at),
        item_id: item?.id,
        product_id: item?.product_id,
        item_name: item?.name,
        item_color: item?.color,
        item_size: item?.size,
        item_price: item?.price,
        item_qty: item?.qty,
        item_total: item ? (Number(item.price) || 0) * (Number(item.qty) || 0) : '',
        status_history: historyText
      };
      rows.push(row);
    });
  });

  if (!rows.length) {
    toast('لا توجد طلبات مطابقة للتصدير', true);
    return;
  }
  // Fixed Arabic column order, independent of object insertion order.
  const orderedRows = rows.map(row => {
    const ordered = {};
    Object.values(columns).forEach(key => { ordered[key] = row[key]; });
    return ordered;
  });
  await exportCSV('maison-noir-all-orders.csv', orderedRows);
  toast('تم تجهيز ملف الطلبات بكل التفاصيل (' + (data.orders || []).length + ' طلب)');
}

/* ---------- Inventory: GET|POST /api/admin/inventory ---------- */
let inventoryCache = [];
async function loadInventory() {
  const r = await api('/api/admin/inventory');
  if (!r.ok || !r.data || !r.data.ok) { toast('تعذر تحميل المخزون — تأكد من تنفيذ ترحيل قاعدة البيانات', true); return; }
  inventoryCache = r.data.products || [];
  $('invProduct').innerHTML = inventoryCache.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name_ar) + (p.color_name ? ' — ' + esc(p.color_name) : '') + ' (#' + esc(p.id) + ')</option>').join('');
  $('inventoryBody').innerHTML = inventoryCache.map(p => {
    let m = {};
    try { m = typeof p.size_stock === 'object' && p.size_stock ? p.size_stock : JSON.parse(p.size_stock || '{}'); } catch (e) { m = {}; }
    const sizes = Object.entries(m).map(([k, v]) => esc(k) + ': ' + esc(v)).join(' · ') || '—';
    return '<tr><td>' + esc(p.name_ar) + '</td><td>' + esc(p.color_name || '—') + '</td><td><b>' + esc(p.stock) + '</b></td><td>' + sizes + '</td><td>' + (p.active ? 'ظاهر' : 'مخفي') + '</td></tr>';
  }).join('') || '<tr><td colspan="5" class="empty">لا توجد منتجات.</td></tr>';
  $('inventoryLogs').innerHTML = (r.data.logs || []).map(x =>
    '<tr><td>' + esc(x.name_ar || 'منتج محذوف') + ' ' + esc(x.color_name || '') + '</td>'
    + '<td><b style="color:' + (x.delta > 0 ? 'var(--ok)' : 'var(--err)') + '">' + (x.delta > 0 ? '+' : '') + esc(x.delta) + '</b></td>'
    + '<td>' + esc(x.size || 'عام') + '</td><td>' + esc(x.note || '—') + '</td><td>' + esc(dt(x.created_at)) + '</td></tr>'
  ).join('') || '<tr><td colspan="5" class="empty">لا توجد حركات مسجلة.</td></tr>';
}

/* ---------- Reviews: GET /api/admin/reviews, POST /api/admin/reviews (delete) ---------- */
let reviewsPage = 1, reviewsCache = [];
async function loadReviews() {
  const q = $('reviewSearch').value.trim();
  const qs = new URLSearchParams({ page: String(reviewsPage) });
  if (q) qs.set('q', q);
  const r = await api('/api/admin/reviews?' + qs.toString());
  if (!r.ok || !r.data || !r.data.ok) { $('reviewsBody').innerHTML = '<tr><td colspan="6" class="empty">تعذر تحميل التقييمات.</td></tr>'; return; }
  reviewsCache = r.data.reviews || [];
  $('reviewsMeta').textContent = r.data.total + ' تقييم · صفحة ' + r.data.page + ' من ' + r.data.pages;
  $('reviewsPrev').disabled = r.data.page <= 1;
  $('reviewsNext').disabled = r.data.page >= r.data.pages;
  $('reviewsBody').innerHTML = reviewsCache.map(x =>
    '<tr><td>' + esc(x.name_ar) + ' ' + esc(x.color_name || '') + '</td>'
    + '<td>' + esc(x.customer_name || x.phone || x.user_id) + '</td>'
    + '<td>' + '★'.repeat(x.rating) + '☆'.repeat(5 - x.rating) + '</td>'
    + '<td>' + esc(x.comment || '—') + '</td><td>' + esc(dt(x.created_at)) + '</td>'
    + '<td><button class="btn btn-danger btn-sm review-delete" data-id="' + esc(x.id) + '" type="button">حذف</button></td></tr>'
  ).join('') || '<tr><td colspan="6" class="empty">لا توجد تقييمات.</td></tr>';
  $('reviewsBody').querySelectorAll('.review-delete').forEach(b => b.onclick = async () => {
    if (!confirm('حذف التقييم نهائيًا؟')) return;
    const z = await api('/api/admin/reviews', { method: 'POST', body: JSON.stringify({ id: +b.dataset.id }) });
    if (!z.ok || !z.data || !z.data.ok) { toast('تعذر حذف التقييم', true); return; }
    toast('تم حذف التقييم'); loadReviews();
  });
}
/* ---------- Abandoned carts: GET /api/admin/abandoned-carts ---------- */
async function loadCarts() {
  const r = await api('/api/admin/abandoned-carts');
  if (!r.ok || !r.data || !r.data.ok) { $('cartsBody').innerHTML = '<tr><td colspan="6" class="empty">تعذر تحميل السلات.</td></tr>'; return; }
  $('cartsBody').innerHTML = (r.data.carts || []).map(c => {
    let phone = String(c.phone || '').replace(/\D/g, '');
    if (phone.startsWith('0')) phone = '20' + phone.slice(1);
    else if (phone && !phone.startsWith('20')) phone = '20' + phone;
    const msg = encodeURIComponent('أهلًا بك من MAISON NOIR، لاحظنا وجود منتجات في سلتك. يسعدنا مساعدتك إذا احتجت أي استفسار.');
    return '<tr><td>' + esc(c.customer_name || c.user_id) + '</td><td dir="ltr">' + esc(c.phone || '—') + '</td>'
      + '<td>' + esc(c.items_count) + '</td><td>' + esc(dt(c.updated_at)) + '</td>'
      + '<td>' + (c.recovered_at ? 'تم الاسترداد' : 'متروكة') + '</td>'
      + '<td>' + (phone ? '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(phone) + '?text=' + msg + '">تواصل يدويًا</a>' : '—') + '</td></tr>';
  }).join('') || '<tr><td colspan="6" class="empty">لا توجد سلات متروكة مسجلة.</td></tr>';
}

/* ---------- Moderation: GET|POST /api/admin/violations, GET|POST|PUT|DELETE /api/admin/banned-patterns ---------- */
async function loadModeration() {
  const [v, p] = await Promise.all([api('/api/admin/violations'), api('/api/admin/banned-patterns')]);
  $('violationsBody').innerHTML = v.ok && v.data && v.data.ok
    ? (v.data.violations || []).map(x => {
        const banned = x.comment_banned_until && Number(x.comment_banned_until) > Date.now();
        return '<tr><td>' + esc(x.user_id) + (banned ? '<div class="mut">محظور حتى ' + esc(dt(x.comment_banned_until)) + '</div>' : '') + '</td>'
          + '<td>' + esc(x.original_text) + '</td><td>' + esc(x.violation_type) + '</td><td>' + esc(x.status) + '</td>'
          + '<td>' + esc(dt(x.created_at)) + '</td>'
          + '<td><div class="row-actions">'
          + '<button class="btn btn-outline btn-sm vio-close" data-id="' + esc(x.id) + '" type="button">إغلاق</button>'
          + '<button class="btn btn-outline btn-sm vio-unban" data-id="' + esc(x.id) + '" type="button">فك الحظر</button>'
          + '<button class="btn btn-danger btn-sm vio-extend" data-id="' + esc(x.id) + '" type="button">تمديد 7 أيام</button>'
          + '</div></td></tr>';
      }).join('') || '<tr><td colspan="6" class="empty">لا توجد مخالفات.</td></tr>'
    : '<tr><td colspan="6" class="empty">تعذر تحميل المخالفات.</td></tr>';
  $('violationsBody').querySelectorAll('.vio-close,.vio-unban,.vio-extend').forEach(b => b.onclick = async () => {
    const action = b.classList.contains('vio-close') ? 'close' : b.classList.contains('vio-unban') ? 'unban' : 'extend_ban';
    const r = await api('/api/admin/violations', { method: 'POST', body: JSON.stringify({ id: +b.dataset.id, action, days: 7 }) });
    if (!r.ok || !r.data || !r.data.ok) { toast('تعذر تنفيذ الإجراء', true); return; }
    toast('تم تنفيذ الإجراء'); loadModeration();
  });

  $('patternsBody').innerHTML = p.ok && p.data && p.data.ok
    ? (p.data.patterns || []).map(x =>
        '<tr><td>' + esc(x.pattern) + '</td><td>' + esc(x.note || '—') + '</td><td>' + (x.active ? 'مفعّل' : 'متوقف') + '</td>'
        + '<td><div class="row-actions">'
        + '<button class="btn btn-outline btn-sm pattern-toggle" data-id="' + esc(x.id) + '" data-active="' + esc(x.active) + '" type="button">' + (x.active ? 'إيقاف' : 'تفعيل') + '</button>'
        + '<button class="btn btn-danger btn-sm pattern-delete" data-id="' + esc(x.id) + '" type="button">حذف</button>'
        + '</div></td></tr>').join('') || '<tr><td colspan="4" class="empty">لا توجد كلمات محظورة مضافة.</td></tr>'
    : '<tr><td colspan="4" class="empty">تعذر تحميل القائمة.</td></tr>';
  $('patternsBody').querySelectorAll('.pattern-toggle').forEach(b => b.onclick = async () => {
    await api('/api/admin/banned-patterns', { method: 'PUT', body: JSON.stringify({ id: +b.dataset.id, active: b.dataset.active !== '1' }) });
    loadModeration();
  });
  $('patternsBody').querySelectorAll('.pattern-delete').forEach(b => b.onclick = async () => {
    if (!confirm('حذف هذا النمط نهائيًا؟')) return;
    await api('/api/admin/banned-patterns', { method: 'DELETE', body: JSON.stringify({ id: +b.dataset.id }) });
    loadModeration();
  });
}
/* ---------- Reports / Settings / Activity ---------- */
async function loadReports() {
  const r = await api('/api/admin/stats');
  if (!r.ok || !r.data || !r.data.ok) return;
  const d = r.data;
  $('reportCards').innerHTML = [
    ['إيراد الطلبات المسلّمة', money(d.revenue)],
    ['إيراد الطلبات المسلّمة (مؤكد)', money(d.delivered_revenue)],
    ['طلبات قيد التنفيذ', d.pending_orders],
    ['طلبات ملغاة', d.cancelled_orders],
    ['متوسط الطلب المسلّم', money(d.average_order)],
    ['عدد العملاء', d.users_count]
  ].map(x => '<div class="card"><div class="v">' + esc(x[1]) + '</div><div class="l">' + esc(x[0]) + '</div></div>').join('');
}
async function loadSettings() {
  const [r, pub] = await Promise.all([api('/api/admin/settings'), fetch('/api/shipping').then(x => x.json()).catch(() => ({}))]);
  if (!r.ok || !r.data || !r.data.ok) {
    $('settingsMsg').textContent = 'تعذر تحميل الإعدادات. تأكد من تنفيذ ترحيل قاعدة البيانات.';
    $('settingsMsg').className = 'msg err'; return;
  }
  const x = r.data.settings;
  $('setWhatsapp').value = x.whatsapp_number || '';
  $('setPhone').value = x.store_phone || '';
  $('setFreeOver').value = x.free_shipping_over || 1000;
  $('setDeliveryMin').value = x.delivery_min_days || 2;
  $('setDeliveryMax').value = x.delivery_max_days || 5;
  let rates = (pub && pub.governorates) || {};
  try { if (x.shipping_rates) rates = Object.assign({}, rates, JSON.parse(x.shipping_rates)); } catch (e) {}
  $('shippingRatesEditor').innerHTML = Object.entries(rates).map(([gov, fee]) =>
    '<div><label>' + esc(gov) + ' (ج.م)</label><input type="number" min="0" max="5000" step="1" data-shipping-rate="' + esc(gov) + '" value="' + (Number(fee) || 0) + '"></div>').join('');
  $('policyShipping').value = x.policy_shipping || 'نوفر التوصيل إلى محافظات مصر. تُحسب رسوم الشحن حسب المحافظة، ويكون الشحن مجانيًا عند بلوغ حد الشحن المجاني المحدد في المتجر.';
  $('policyExchange').value = x.policy_exchange || 'للاستبدال أو الاسترجاع، يرجى التواصل مع خدمة العملاء قبل إرسال المنتج لتأكيد الأهلية والإجراءات.';
  $('policyPrivacy').value = x.policy_privacy || 'نستخدم بيانات الحساب ورقم الهاتف وعناوين التوصيل ومعلومات الطلب لتشغيل المتجر وتأكيد الطلبات وتوصيل المنتجات وتقديم الدعم.';
  $('policyTerms').value = x.policy_terms || 'تخضع الطلبات لتوافر المنتجات والمقاسات والمخزون، ويتم تأكيد السعر النهائي ورسوم الشحن عند إتمام الطلب.';
  $('settingsMsg').textContent = 'تم تحميل الإعدادات المحفوظة.'; $('settingsMsg').className = 'msg ok';
}
async function loadActivity() {
  const r = await api('/api/admin/activity');
  if (!r.ok || !r.data || !r.data.ok) { $('activityBody').innerHTML = '<tr><td colspan="5" class="empty">تعذر تحميل سجل النشاط.</td></tr>'; return; }
  $('activityBody').innerHTML = (r.data.activity || []).map(x =>
    '<tr><td>' + esc(x.admin_id) + '</td><td>' + esc(x.action) + '</td><td>' + esc(x.entity_type) + ' #' + esc(x.entity_id || '') + '</td><td>' + esc(x.details || '') + '</td><td>' + esc(dt(x.created_at)) + '</td></tr>'
  ).join('') || '<tr><td colspan="5" class="empty">لا توجد حركات مسجلة حتى الآن.</td></tr>';
}
/* ---------- Tabs + toolbar bindings ---------- */
document.querySelectorAll('.tab').forEach(tab => {
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', 'view-' + tab.dataset.view);
  tab.setAttribute('aria-selected', tab.classList.contains('on') ? 'true' : 'false');
  tab.onclick = () => {
    document.querySelectorAll('.tab').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-selected', 'false'); });
    document.querySelectorAll('.view').forEach(x => x.classList.remove('on'));
    tab.classList.add('on');
    tab.setAttribute('aria-selected', 'true');
    const view = $('view-' + tab.dataset.view);
    if (view) view.classList.add('on');
    const pageTitle = view && view.querySelector('h1') ? view.querySelector('h1').textContent.trim() : '';
    const workspaceTitle = document.querySelector('.workspace-bar strong');
    if (workspaceTitle && pageTitle) workspaceTitle.textContent = pageTitle;
    const v = tab.dataset.view;
    if (v === 'overview') loadOverview();
    if (v === 'orders') loadOrders();
    if (v === 'products') loadProducts();
    if (v === 'coupons') loadCoupons();
    if (v === 'users') loadUsers();
    if (v === 'inventory') loadInventory();
    if (v === 'reviews') loadReviews();
    if (v === 'marketing') loadCarts();
    if (v === 'moderation') loadModeration();
    if (v === 'reports') loadReports();
    if (v === 'activity') loadActivity();
    if (v === 'settings') loadSettings();
  };
});
$('refreshOrders').onclick = loadOrders;
$('orderSearch').oninput = () => { ordersPage = 1; loadOrders(); };
$('ordersPrev').onclick = () => { ordersPage = Math.max(1, ordersPage - 1); loadOrders(); };
$('ordersNext').onclick = () => { ordersPage++; loadOrders(); };
$('orderStatusFilter').onchange = () => { ordersPage = 1; loadOrders(); };
$('refreshUsers').onclick = () => { usersPage = 1; loadUsers(); };
$('userSearch').oninput = () => { usersPage = 1; loadUsers(); };
$('usersPrev').onclick = () => { usersPage = Math.max(1, usersPage - 1); loadUsers(); };
$('usersNext').onclick = () => { usersPage++; loadUsers(); };
$('refreshInventory').onclick = loadInventory;
$('saveInventory').onclick = async () => {
  const body = { product_id: +$('invProduct').value, delta: +$('invDelta').value, size: $('invSize').value.trim(), note: $('invNote').value.trim() };
  if (!body.product_id || !Number.isInteger(body.delta) || !body.delta) { $('inventoryMsg').textContent = 'أدخل منتجًا وتغيير كمية صحيحًا.'; $('inventoryMsg').className = 'msg err'; return; }
  const r = await api('/api/admin/inventory', { method: 'POST', body: JSON.stringify(body) });
  const ok = r.ok && r.data && r.data.ok;
  $('inventoryMsg').textContent = ok ? 'تم حفظ حركة المخزون.' : ((r.data && r.data.error === 'INSUFFICIENT_STOCK_OR_CONFLICT') ? 'الكمية لا تسمح بهذا الخصم.' : 'تعذر حفظ الحركة.');
  $('inventoryMsg').className = 'msg ' + (ok ? 'ok' : 'err');
  if (ok) { $('invDelta').value = ''; $('invNote').value = ''; loadInventory(); }
};
$('refreshReviews').onclick = loadReviews;
$('reviewSearch').oninput = () => { reviewsPage = 1; loadReviews(); };
$('reviewsPrev').onclick = () => { reviewsPage = Math.max(1, reviewsPage - 1); loadReviews(); };
$('reviewsNext').onclick = () => { reviewsPage++; loadReviews(); };
$('refreshCarts').onclick = loadCarts;
$('refreshModeration').onclick = loadModeration;
$('refreshReports').onclick = loadReports;
$('refreshActivity').onclick = loadActivity;
$('reloadSettings').onclick = loadSettings;
$('savePolicies').onclick = async () => {
  const body = {
    policy_shipping: $('policyShipping').value, policy_exchange: $('policyExchange').value,
    policy_privacy: $('policyPrivacy').value, policy_terms: $('policyTerms').value
  };
  const r = await api('/api/admin/settings', { method: 'POST', body: JSON.stringify(body) });
  $('policyMsg').textContent = r.ok ? 'تم حفظ السياسات.' : 'تعذر حفظ السياسات.';
  $('policyMsg').className = 'msg ' + (r.ok ? 'ok' : 'err');
};
$('saveSettings').onclick = async () => {
  const body = {
    whatsapp_number: $('setWhatsapp').value.trim(), store_phone: $('setPhone').value.trim(),
    free_shipping_over: $('setFreeOver').value, delivery_min_days: $('setDeliveryMin').value, delivery_max_days: $('setDeliveryMax').value,
    shipping_rates: JSON.stringify(Object.fromEntries([...document.querySelectorAll('[data-shipping-rate]')].map(el => [el.dataset.shippingRate, Number(el.value)])))
  };
  const r = await api('/api/admin/settings', { method: 'POST', body: JSON.stringify(body) });
  $('settingsMsg').textContent = (r.ok && r.data && r.data.ok) ? 'تم حفظ إعدادات المتجر.' : 'تعذر الحفظ: ' + ((r.data && r.data.error) || 'راجع البيانات');
  $('settingsMsg').className = 'msg ' + (r.ok ? 'ok' : 'err');
};
$('addPattern').onclick = async () => {
  const pattern = $('banPattern').value.trim(), note = $('banNote').value.trim();
  if (!pattern) { $('patternMsg').textContent = 'اكتب الكلمة أو النمط أولًا.'; $('patternMsg').className = 'msg err'; return; }
  const r = await api('/api/admin/banned-patterns', { method: 'POST', body: JSON.stringify({ pattern, note }) });
  const ok = r.ok && r.data && r.data.ok;
  $('patternMsg').textContent = ok ? 'تمت إضافة النمط.' : 'تعذر إضافة النمط.';
  $('patternMsg').className = 'msg ' + (ok ? 'ok' : 'err');
  if (ok) { $('banPattern').value = ''; $('banNote').value = ''; loadModeration(); }
};
$('exportOrders').onclick = async () => {
  const button = $('exportOrders');
  if (button) { button.disabled = true; button.dataset.oldText = button.textContent; button.textContent = 'جارٍ تجهيز الملف…'; }
  try {
    await exportAllOrdersCSV(true);
  } catch (e) {
    toast(e.message || 'تعذر تصدير الطلبات', true);
  } finally {
    if (button) { button.disabled = false; button.textContent = button.dataset.oldText || 'تصدير كل الطلبات CSV'; }
  }
};
$('exportUsers').onclick = async () => {
  try {
    const rows = await fetchAllPages('/api/admin/users');
    exportCSV('maison-noir-customers.csv', rows.map(u => ({ name: u.customer_name, phone: u.phone, orders: u.orders_count, delivered_spend: u.total_spent, is_admin: u.is_admin, created_at: dt(u.created_at) })));
  } catch (e) { toast(e.message, true); }
};
$('exportReviews').onclick = async () => {
  try {
    const rows = await fetchAllPages('/api/admin/reviews');
    exportCSV('maison-noir-reviews.csv', rows.map(x => ({ product: x.name_ar, customer: x.customer_name, phone: x.phone, rating: x.rating, comment: x.comment, created_at: dt(x.created_at) })));
  } catch (e) { toast(e.message, true); }
};
$('reportOrders').onclick = async () => {
  const button = $('reportOrders');
  if (button) { button.disabled = true; button.dataset.oldText = button.textContent; button.textContent = 'جارٍ تجهيز الملف…'; }
  try {
    await exportAllOrdersCSV(false);
  } catch (e) {
    toast(e.message || 'تعذر تصدير الطلبات', true);
  } finally {
    if (button) { button.disabled = false; button.textContent = button.dataset.oldText || 'تقرير الطلبات'; }
  }
};
$('reportProducts').onclick = async () => {
  const r = await api('/api/admin/products');
  if (r.ok && r.data && r.data.ok) exportCSV('maison-noir-inventory.csv', (r.data.products || []).map(x => ({ id: x.id, name: x.name_ar, color: x.color_name, price: x.price, stock: x.stock, active: x.active })));
};
$('reportUsers').onclick = async () => {
  try {
    const rows = await fetchAllPages('/api/admin/users');
    exportCSV('maison-noir-customers.csv', rows.map(x => ({ name: x.customer_name, phone: x.phone, orders: x.orders_count, total_spent: x.total_spent })));
  } catch (e) { toast(e.message, true); }
};
$('reportReviews').onclick = async () => {
  try {
    const rows = await fetchAllPages('/api/admin/reviews');
    exportCSV('maison-noir-reviews.csv', rows.map(x => ({ product: x.name_ar, customer: x.customer_name, rating: x.rating, comment: x.comment })));
  } catch (e) { toast(e.message, true); }
};
$('toStore').onclick = () => { location.href = '/'; };
$('logout').onclick = async () => {
  try { await fetch('/api/logout', { method: 'POST' }); } catch (e) {}
  location.href = '/login.html';
};

/* ---------- Auth guard (client-side mirror; server still enforces) ---------- */
(async function init() {
  const { ok, data } = await api('/api/me');
  if (!ok || !data || !data.ok) { location.href = '/login.html'; return; }
  if (!data.is_admin) {
    $('guard').hidden = false;
    $('guard').textContent = 'الحساب ده مش أدمن.';
    location.href = '/';
    return;
  }
  ME = data;
  $('app').hidden = false;
  loadOverview();
})();













