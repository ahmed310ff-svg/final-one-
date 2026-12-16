/* Contact: customer service is fixed to MN.support (01064305933); delivery ETA from GET /api/shipping */
(async function loadContact() {
  const a = document.getElementById('contactWhatsapp');
  const call = document.getElementById('contactCall');
  const details = document.getElementById('contactDetails');
  if (a) { a.href = MN.supportLink('محتاج مساعدة من خدمة العملاء'); a.style.display = ''; }
  if (call) call.href = 'tel:' + MN.support.phone;
  if (details) details.textContent = 'خدمة العملاء: ' + MN.support.phone;
  const eta = document.getElementById('contactDelivery');
  try {
    const r = await MN.req('/api/shipping');
    const d = r.data;
    if (!d || !d.ok) throw new Error('shipping unavailable');
    if (eta) eta.textContent = 'توصيل لكل محافظات مصر خلال ' + (d.delivery_min_days || 2) + '–' + (d.delivery_max_days || 5) + ' أيام عمل';
  } catch (e) {
    if (eta) eta.textContent = 'توصيل لكل محافظات مصر';
  }
})();
