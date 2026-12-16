/* Order success: match ?order= against GET /api/my-orders (signed-in user) */
const q = new URLSearchParams(location.search);
const orderParam = q.get('order') || '';
const numberEl = document.getElementById('orderNumber');
const totalEl = document.getElementById('orderTotal');
const trackLink = document.getElementById('trackLink');

if (orderParam) {
  numberEl.textContent = orderParam;
  numberEl.dir = 'ltr';
  trackLink.href = '/track.html?order=' + encodeURIComponent(orderParam);
}
(async () => {
  try {
    const me = await MN.me();
    if (!me || !me.ok || !orderParam) return;
    const r = await MN.req('/api/my-orders');
    const found = (r.data.orders || []).find(o => String(o.id) === String(orderParam) || String(o.tracking_code || '') === String(orderParam));
    if (!found) return;
    numberEl.textContent = found.tracking_code || ('#' + found.id);
    totalEl.textContent = 'إجمالي الطلب: ' + MN.money(found.total);
    trackLink.href = '/track.html?order=' + encodeURIComponent(found.tracking_code || found.id);
  } catch (e) {}
})();

if (typeof MN.curtainCall === 'function') MN.curtainCall();
