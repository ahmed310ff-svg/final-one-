MN.shipping().then(d=>{if(d?.ok){const t=document.querySelector('.topbar');if(t)t.textContent='شحن مجاني للطلبات من '+Number(d.free_over||1000).toLocaleString('ar-EG')+' ج.م فأكثر'}}).catch(()=>{});
