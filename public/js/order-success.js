const q = new URLSearchParams(location.search);
const order = q.get('order') || '';
const total = Number(q.get('total') || 0);
document.getElementById('orderNumber').textContent = order ? '#' + order : '—';
document.getElementById('orderTotal').textContent = total ? 'إجمالي الطلب: ' + MN.money(total) : '';
document.getElementById('trackLink').href = '/track.html' + (order ? '?order=' + encodeURIComponent(order) : '');
