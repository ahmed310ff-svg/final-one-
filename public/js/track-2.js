const params = new URLSearchParams(location.search);
const pre = params.get('order');
if (pre) document.getElementById('orderId').value = pre;
const labels = {pending:'تم استلام الطلب',confirmed:'تم تأكيد الطلب',processing:'قيد التجهيز',shipped:'تم الشحن',out_for_delivery:'خرج للتوصيل',delivered:'تم التسليم',returned:'مرتجع',cancelled:'تم إلغاء الطلب'};
const steps = ['pending','confirmed','processing','shipped','out_for_delivery','delivered'];
const date = v => { if(!v) return ''; const n=Number(v); const d=new Date(n < 1e12 ? n*1000 : n); return isNaN(d.getTime())?'':d.toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'}); };
async function track(){
  const id=document.getElementById('orderId').value.trim();
  const phone=document.getElementById('phone').value.trim();
  const result=document.getElementById('result');
  if(!id||!phone){MN.toast('أدخل رقم الطلب ورقم الهاتف',true);return;}
  const btn=document.getElementById('trackBtn');btn.disabled=true;btn.textContent='جاري التحقق...';
  result.innerHTML='<p style="text-align:center;color:var(--muted);margin-top:22px">جاري البحث عن طلبك...</p>';
  try{
    const r=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_ref:id,phone}),cache:'no-store'});
    const d=await r.json();
    if(!r.ok||!d.ok||!d.order){
      const msg=d.error==='NOT_FOUND'?'لم نعثر على طلب بهذه البيانات. راجع رقم الطلب ورقم الهاتف.':d.error==='BAD_INPUT'?'رقم الهاتف أو رقم الطلب غير صحيح.':'تعذر تحميل بيانات الطلب الآن. حاول مرة أخرى.';
      result.innerHTML=`<div class="empty-state" style="margin-top:24px"><h3>لم نتمكن من عرض الطلب</h3><p>${MN.esc(msg)}</p></div>`;return;
    }
    const o=d.order;const history=o.history||[];
    const seen=new Map();history.forEach(h=>seen.set(h.new_status,h));
    if(!seen.has('pending'))seen.set('pending',{new_status:'pending',created_at:o.created_at});
    const currentIndex=steps.indexOf(o.status);
    const timeline=(o.status==='cancelled'||o.status==='returned')
      ? `<div class="timeline-item done"><span class="timeline-dot"></span><div><div class="timeline-title">${labels[o.status]}</div><div class="timeline-date">${date(history.at(-1)?.created_at)}</div></div></div>`
      : steps.map((st,i)=>{const h=seen.get(st);const done=(currentIndex>=0&&i<=currentIndex)||!!h;return `<div class="timeline-item ${done?'done':''}"><span class="timeline-dot"></span><div><div class="timeline-title">${labels[st]}</div>${h?`<div class="timeline-date">${date(h.created_at)}</div>`:''}</div></div>`;}).join('');
    const items=(o.items||[]).map(it=>`<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;font-size:13px"><span>${MN.esc(it.name)}${it.color?' · '+MN.esc(it.color):''}${it.size?' · '+MN.esc(it.size):''} × ${MN.esc(it.qty)}</span><strong>${MN.money(Number(it.price)*Number(it.qty))}</strong></div>`).join('');
    result.innerHTML=`<div class="track-card"><div style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:start"><div><span class="eyebrow">ORDER #${MN.esc(o.tracking_code||o.id)}</span><h2 style="font-family:var(--font-serif);font-size:25px;margin-top:6px">${MN.esc(labels[o.status]||o.status)}</h2></div><strong style="font-size:18px">${MN.money(o.total)}</strong></div><div class="track-grid"><div class="track-field"><small>الاسم</small>${MN.esc(o.customer_name||'—')}</div><div class="track-field"><small>المحافظة</small>${MN.esc(o.governorate||'—')}</div><div class="track-field"><small>تاريخ الطلب</small>${date(o.created_at)||'—'}</div><div class="track-field"><small>العنوان</small>${MN.esc(o.address||'—')}</div></div><div class="timeline"><h3 style="margin-bottom:20px">مراحل طلبك</h3>${timeline}</div>${(o.shipping_company||o.tracking_number||o.estimated_delivery)?`<div class="track-items"><h3>بيانات الشحن</h3><div class="track-grid"><div class="track-field"><small>شركة الشحن</small>${MN.esc(o.shipping_company||'سيتم التحديث عند الشحن')}</div><div class="track-field"><small>رقم التتبع</small>${MN.esc(o.tracking_number||'لم يصدر بعد')}</div><div class="track-field"><small>موعد التسليم المتوقع</small>${o.estimated_delivery?new Date(o.estimated_delivery+'T00:00:00').toLocaleDateString('ar-EG'):'سيتم تحديده'}</div></div></div>`:''}${items?`<div class="track-items"><h3 style="margin-bottom:8px">تفاصيل المنتجات</h3>${items}</div>`:''}</div>`;
  }catch(e){result.innerHTML='<div class="empty-state" style="margin-top:24px"><p>حدث خطأ أثناء الاتصال. تحقق من الإنترنت وحاول مرة أخرى.</p></div>';}
  finally{btn.disabled=false;btn.textContent='عرض حالة الطلب';}
}
document.getElementById('trackBtn').onclick=track;
