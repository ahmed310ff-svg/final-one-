/* Order tracking: POST /api/track {order_ref, phone} — tracking_code + phone only */
const trackParams = new URLSearchParams(location.search);
const pre = trackParams.get('order');
if (pre) document.getElementById('orderId').value = pre;

const TRACK_LABELS = {
  pending: 'تم استلام الطلب', confirmed: 'تم تأكيد الطلب', processing: 'قيد التجهيز',
  shipped: 'تم الشحن', out_for_delivery: 'خرج للتوصيل', delivered: 'تم التسليم',
  returned: 'مرتجع', cancelled: 'تم إلغاء الطلب'
};
const TRACK_STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered'];
const fmtDate = v => {
  if (!v) return '';
  const n = Number(v);
  const d = new Date(n < 1e12 ? n * 1000 : n);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
};

async function track() {
  const id = document.getElementById('orderId').value.trim().toUpperCase();
  const phone = MN.normalizeDigits(document.getElementById('phone').value).slice(0, 15);
  const result = document.getElementById('result');
  if (!id || !phone) { MN.toast('أدخل كود التتبع ورقم الهاتف', true); return; }
  const btn = document.getElementById('trackBtn');
  btn.disabled = true; btn.textContent = 'جاري التحقق...';
  result.innerHTML = '<p style="text-align:center;color:var(--muted);margin-top:22px">جاري البحث عن طلبك...</p>';
  try {
    const r = await MN.req('/api/track', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_ref: id, phone })
    });
    const d = r.data;
    if (!r.ok || !d.ok || !d.order) {
      const msg = d.error === 'NOT_FOUND'
        ? 'لم نعثر على طلب بهذه البيانات. راجع كود التتبع ورقم الهاتف.'
        : d.error === 'BAD_INPUT'
          ? 'رقم الهاتف أو كود التتبع غير صحيح.'
          : d.error === 'RATE_LIMIT'
            ? 'محاولات كثيرة — انتظر قليلًا ثم حاول مرة أخرى.'
            : 'تعذر تحميل بيانات الطلب الآن. حاول مرة أخرى.';
      result.innerHTML = '<div class="empty-state" style="margin-top:20px"><h3>لم نتمكن من عرض الطلب</h3><p>' + MN.esc(msg) + '</p></div>';
      return;
    }
    renderTracked(d.order, result);
  } catch (e) {
    result.innerHTML = '<div class="empty-state" style="margin-top:20px"><p>حدث خطأ أثناء الاتصال. تحقق من الإنترنت وحاول مرة أخرى.</p></div>';
  } finally {
    btn.disabled = false; btn.textContent = 'عرض حالة الطلب';
  }
}
function renderTracked(o, result) {
  const history = o.history || [];
  const seen = new Map();
  history.forEach(h => seen.set(h.new_status, h));
  if (!seen.has('pending')) seen.set('pending', { new_status: 'pending', created_at: o.created_at });
  const timeline = (o.status === 'cancelled' || o.status === 'returned')
    ? '<div class="timeline-item done"><span class="timeline-dot"></span><div><div class="timeline-title">' + MN.esc(TRACK_LABELS[o.status]) + '</div><div class="timeline-date">' + MN.esc(fmtDate(history.length ? history[history.length - 1].created_at : o.created_at)) + '</div></div></div>'
    : TRACK_STEPS.map(st => {
        const h = seen.get(st);
        return '<div class="timeline-item ' + (h ? 'done' : '') + '"><span class="timeline-dot"></span><div><div class="timeline-title">' + MN.esc(TRACK_LABELS[st]) + '</div>'
          + (h ? '<div class="timeline-date">' + MN.esc(fmtDate(h.created_at)) + (h.note ? ' — ' + MN.esc(h.note) : '') + '</div>' : '')
          + '</div></div>';
      }).join('');
  const items = (o.items || []).map(it => {
    const variant = [it.color, it.size].filter(Boolean).map(MN.esc).join(' · ');
    return '<div class="track-item"><span>' + MN.esc(it.name) + (variant ? ' · ' + variant : '') + ' × ' + MN.esc(it.qty) + '</span><strong>' + MN.money(Number(it.price) * Number(it.qty)) + '</strong></div>';
  }).join('');
  const etaDate = o.estimated_delivery ? new Date(o.estimated_delivery + 'T00:00:00') : null;
  const etaText = etaDate && !Number.isNaN(etaDate.getTime()) ? etaDate.toLocaleDateString('ar-EG') : 'سيتم تحديده';
  const shipHtml = (o.shipping_company || o.tracking_number || o.estimated_delivery)
    ? '<div class="track-items"><h3 style="margin:0 0 12px">بيانات الشحن</h3><div class="track-grid">'
      + '<div class="track-field"><small>شركة الشحن</small>' + MN.esc(o.shipping_company || 'سيتم التحديث عند الشحن') + '</div>'
      + '<div class="track-field"><small>رقم التتبع</small>' + (o.tracking_number ? '<span dir="ltr">' + MN.esc(o.tracking_number) + '</span>' : 'لم يصدر بعد') + '</div>'
      + '<div class="track-field"><small>موعد التسليم المتوقع</small>' + MN.esc(etaText) + '</div>'
      + '</div></div>' : '';
  result.innerHTML = '<div class="track-card">'
    + '<div style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:start">'
    + '<div><span class="eyebrow">ORDER #' + MN.esc(o.tracking_code || o.id) + '</span><h2 style="font-size:25px;margin:6px 0 0">' + MN.esc(TRACK_LABELS[o.status] || o.status) + '</h2></div>'
    + '<strong style="font-size:19px">' + MN.money(o.total) + '</strong></div>'
    + '<div class="track-grid">'
    + '<div class="track-field"><small>الاسم</small>' + MN.esc(o.customer_name || '—') + '</div>'
    + '<div class="track-field"><small>المحافظة</small>' + MN.esc(o.governorate || '—') + '</div>'
    + '<div class="track-field"><small>تاريخ الطلب</small>' + MN.esc(fmtDate(o.created_at) || '—') + '</div>'
    + '<div class="track-field"><small>العنوان</small>' + MN.esc(o.address || '—') + '</div>'
    + '</div>'
    + '<div class="timeline"><h3 style="margin:0 0 18px">مراحل طلبك</h3>' + timeline + '</div>'
    + shipHtml
    + (items ? '<div class="track-items"><h3 style="margin:0 0 10px">تفاصيل المنتجات</h3>' + items + '</div>' : '')
    + '</div>';
}
document.getElementById('trackBtn').onclick = track;
document.getElementById('phone').addEventListener('keydown', e => { if (e.key === 'Enter') track(); });
document.getElementById('orderId').addEventListener('keydown', e => { if (e.key === 'Enter') track(); });
