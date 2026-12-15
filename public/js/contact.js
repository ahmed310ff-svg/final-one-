/* Contact: GET /api/shipping (whatsapp_number, store_phone, delivery days) */
(async function loadContact() {
  try {
    const r = await MN.req('/api/shipping');
    const d = r.data;
    if (!d || !d.ok) throw new Error('shipping unavailable');
    const a = document.getElementById('contactWhatsapp');
    const details = document.getElementById('contactDetails');
    const parts = [];
    if (d.whatsapp_number) {
      let wa = String(d.whatsapp_number).replace(/\D/g, '');
      if (wa.startsWith('00')) wa = wa.slice(2);
      else if (wa.startsWith('0')) wa = '20' + wa.slice(1);
      a.href = 'https://wa.me/' + wa;
      a.style.display = '';
    } else {
      a.style.display = 'none';
      parts.push('التواصل عبر واتساب غير متاح حاليًا');
    }
    if (d.store_phone) parts.push('الهاتف: ' + d.store_phone);
    if (details) details.textContent = parts.join(' · ');
    const eta = document.getElementById('contactDelivery');
    if (eta) eta.textContent = 'توصيل لكل محافظات مصر خلال ' + (d.delivery_min_days || 2) + '–' + (d.delivery_max_days || 5) + ' أيام عمل';
  } catch (e) {
    const a = document.getElementById('contactWhatsapp');
    if (a) a.style.display = 'none';
    const details = document.getElementById('contactDetails');
    if (details) details.textContent = 'تعذر تحميل بيانات التواصل حاليًا — حاول مرة أخرى لاحقًا';
    const eta = document.getElementById('contactDelivery');
    if (eta) eta.textContent = 'توصيل لكل محافظات مصر';
  }
})();
