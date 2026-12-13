function imgFallback(img){img.onerror=null;img.src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect fill="#ece6d8" width="48" height="48" rx="10"/><text x="50%" y="50%" font-size="24" text-anchor="middle" dominant-baseline="middle">🛍️</text></svg>');}

const $ = id => document.getElementById(id);
const money = n => (n || 0).toLocaleString("ar-EG") + " ج.م";
const dt = ms => new Date(ms).toLocaleString("ar-EG", {dateStyle:"medium", timeStyle:"short"});

// تأمين أي نص جاي من المستخدمين قبل ما يتعرض في الصفحة
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const STATUS_LABEL = {pending:"تم استلام الطلب", confirmed:"تم تأكيد الطلب", processing:"قيد التجهيز", shipped:"تم الشحن", out_for_delivery:"خرج للتوصيل", delivered:"تم التسليم", cancelled:"ملغي"};
const STATUS_NEXT = {pending:["confirmed","processing","cancelled"],confirmed:["processing","cancelled"],processing:["shipped","cancelled"],shipped:["out_for_delivery","delivered"],out_for_delivery:["delivered"],delivered:[],cancelled:[]};

let ME = null;

async function api(path, opts){
  const res = await fetch(path, Object.assign({headers:{"Content-Type":"application/json"}}, opts || {}));
  let data = null;
  try{ data = await res.json(); }catch(e){}
  return {ok: res.ok, status: res.status, data};
}

// ---------- نظرة عامة ----------
async function loadOverview(){
  const {ok, data} = await api("/api/admin/stats");
  if(!ok || !data || !data.ok) return;
  $("statCards").innerHTML = [
    ["قيمة الطلبات غير الملغاة", money(data.revenue)],
    ["إيراد الطلبات المسلّمة", money(data.delivered_revenue)],
    ["طلبات قيد التنفيذ", data.pending_orders],
    ["الطلبات الملغاة", data.cancelled_orders],
    ["متوسط الطلب المسلّم", money(data.average_order)],
    ["طلبات آخر 30 يوم", data.last30_orders],
    ["إيراد آخر 30 يوم", money(data.last30_revenue)],
    ["عدد العملاء", data.users_count],
    ["المنتجات المفعّلة", data.products_count]
  ].map(([l,v]) => '<div class="card"><div class="v">'+v+'</div><div class="l">'+l+'</div></div>').join("");

  $("topTable").querySelector("tbody").innerHTML = (data.top_products || []).map(p =>
    "<tr><td>"+esc(p.name||"—")+(p.color?" <span class='mut'>— "+esc(p.color)+"</span>":"")+"</td><td>"+p.qty+"</td><td>"+money(p.revenue)+"</td></tr>"
  ).join("") || '<tr><td colspan="3" class="empty">لا توجد طلبات بعد</td></tr>';

  $("statusTable").querySelector("tbody").innerHTML = (data.by_status || []).map(s =>
    "<tr><td><span class='badge st-"+esc(s.status)+"'>"+esc(STATUS_LABEL[s.status]||s.status)+"</span></td><td>"+s.n+"</td></tr>"
  ).join("") || '<tr><td colspan="2" class="empty">لا توجد طلبات بعد</td></tr>';

  // daily chart
  const daily = data.daily || [];
  const chart = $("dailyChart");
  if(chart){
    if(!daily.length){ chart.innerHTML = '<div class="empty">لا بيانات بعد</div>'; }
    else {
      const maxR = Math.max(1, ...daily.map(d => +d.revenue || 0));
      chart.innerHTML = daily.map(d => {
        const h = Math.max(8, Math.round((+d.revenue||0) / maxR * 120));
        const label = (d.day||"").slice(5);
        return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:28px">'+
          '<div title="'+money(d.revenue)+' / '+d.orders+' طلب" style="width:100%;max-width:28px;height:'+h+'px;background:linear-gradient(180deg,var(--gold-2),var(--gold));border-radius:8px 8px 4px 4px"></div>'+
          '<div style="font-size:10px;color:var(--mute);margin-top:4px">'+label+'</div></div>';
      }).join("");
    }
  }
  const lowBody = $("lowStockTable") && $("lowStockTable").querySelector("tbody");
  if(lowBody){
    const low = data.low_stock || [];
    lowBody.innerHTML = low.length
      ? low.map(p => "<tr><td>"+esc(p.name_ar)+(p.color_name?" <span class='mut'>— "+esc(p.color_name)+"</span>":"")+"</td><td><strong style='color:var(--err)'>"+p.stock+"</strong></td></tr>").join("")
      : '<tr><td colspan="2" class="empty">كل المنتجات مخزونها كويس</td></tr>';
  }
}

// ---------- الطلبات ----------
let ordersPage=1,usersPage=1,reviewsPage=1,ordersCache=[],usersCache=[],reviewsCache=[],inventoryCache=[];
async function loadOrders(){
 const status=$("orderStatusFilter").value,q=$("orderSearch")?.value.trim()||"";
 const qs=new URLSearchParams({page:String(ordersPage)});if(status)qs.set("status",status);if(q)qs.set("q",q);
 const {ok,data}=await api("/api/admin/orders?"+qs.toString());const body=$("ordersBody");
 if(!ok||!data?.ok){body.innerHTML='<tr><td colspan="7" class="empty">تعذر تحميل الطلبات. حاول مرة أخرى.</td></tr>';return}
 ordersCache=data.orders||[];$('ordersMeta').textContent=`${data.total} طلب · صفحة ${data.page} من ${data.pages}`;$('ordersPrev').disabled=data.page<=1;$('ordersNext').disabled=data.page>=data.pages;
 if(!ordersCache.length){body.innerHTML='<tr><td colspan="7" class="empty">لا توجد طلبات مطابقة للبحث.</td></tr>';return}
 body.innerHTML=ordersCache.map(o=>{const opts=[o.status,...(STATUS_NEXT[o.status]||[])].map(st=>`<option value="${st}" ${st===o.status?'selected':''}>${STATUS_LABEL[st]}</option>`).join('');return `<tr data-id="${esc(o.id)}"><td>#${esc(o.id)}</td><td>${esc(o.customer_name)}<div class="mut">${esc(o.user_id||'طلب كضيف')}</div></td><td dir="ltr">${esc(o.phone)}</td><td>${money(o.total)}</td><td><select class="st" data-id="${esc(o.id)}">${opts}</select></td><td class="mut">${dt(o.created_at)}</td><td><button class="btn ghost details-btn" data-id="${esc(o.id)}">التفاصيل</button></td></tr>`}).join('');
 body.querySelectorAll('select.st').forEach(sel=>sel.onchange=async()=>{const id=sel.dataset.id,chosen=sel.value;sel.disabled=true;const r=await api('/api/admin/orders/'+id,{method:'POST',body:JSON.stringify({status:chosen})});sel.disabled=false;if(!r.ok||!r.data?.ok){alert(r.data?.error==='INVALID_TRANSITION'?'لا يمكن تخطي مراحل الشحن. حدّث الحالة بالترتيب.':'تعذر تحديث حالة الطلب.');await loadOrders()}else{toast('تم تحديث حالة الطلب');await loadOrders()}});
 body.querySelectorAll('.details-btn').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.id,old=body.querySelector(`tr.details-row[data-for="${id}"]`);if(old){old.remove();return}body.querySelectorAll('.details-row').forEach(x=>x.remove());const r=await api('/api/admin/orders/'+id);if(!r.ok||!r.data?.ok)return;const d=r.data,tr=document.createElement('tr');tr.className='details-row';tr.dataset.for=id;const items=(d.items||[]).map(it=>`${esc(it.name)} ${[it.color,it.size].filter(Boolean).map(esc).join(' · ')} × ${it.qty} = ${money(it.price*it.qty)}`).join('<br>');const hist=(d.history||[]).map(h=>`${esc(STATUS_LABEL[h.new_status]||h.new_status)} — ${dt(h.created_at)} ${esc(h.note||'')}`).join('<br>')||'لا يوجد سجل سابق';tr.innerHTML=`<td colspan="7"><b>العنوان:</b> ${esc(d.order.address)}<br><b>الأصناف:</b><br>${items}<br><br><b>بيانات الشحن الداخلية:</b><div class="form-grid"><div><label>شركة الشحن</label><input class="ship-company" value="${esc(d.order.shipping_company||'')}"></div><div><label>رقم التتبع / البوليصة</label><input class="ship-track" value="${esc(d.order.tracking_number||'')}"></div><div><label>موعد التسليم المتوقع</label><input class="ship-eta" type="date" value="${esc(d.order.estimated_delivery||'')}"></div><div class="full"><label>ملاحظة داخلية (لا تظهر للعميل)</label><textarea class="ship-note" rows="2">${esc(d.order.admin_note||'')}</textarea></div></div><button class="btn brand save-shipping" style="margin-top:10px">حفظ بيانات الشحن</button><div class="msg ship-msg"></div><br><br><b>سجل الحالة:</b><br>${hist}</td>`;tr.querySelector('.save-shipping').onclick=async()=>{const body={shipping_company:tr.querySelector('.ship-company').value,tracking_number:tr.querySelector('.ship-track').value,estimated_delivery:tr.querySelector('.ship-eta').value,admin_note:tr.querySelector('.ship-note').value};const z=await api('/api/admin/orders/'+id,{method:'POST',body:JSON.stringify(body)});const m=tr.querySelector('.ship-msg');m.textContent=z.ok?'تم حفظ بيانات الشحن.':'تعذر حفظ بيانات الشحن.';m.className='msg '+(z.ok?'ok':'err')};btn.closest('tr').after(tr)});
}

// ---------- المنتجات (كل لون = منتج مستقل) ----------
let productsCache = [];
let editingProductId = null;           // null = إنشاء منتج جديد
let pform = {hasSizes:false, sizes:[], images:[], hexOn:false, baseRow:null, originalGroup:null};
const LOW_STOCK = 5;
const NEW_GROUP = "__new";
const newKey = () => "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function toast(msg, err){
  let el = document.getElementById("adminToast");
  if(!el){ el = document.createElement("div"); el.id = "adminToast"; el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg; el.classList.toggle("err", !!err); el.classList.add("on");
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 3800);
}
const PRODUCT_ERRORS = {
  MISSING_FIELDS:"لازم تملأ الاسم (عربي/إنجليزي) والفئة.", BAD_PRICE:"السعر لازم يكون رقم أكبر من صفر.",
  DUPLICATE_COLOR:"اللون ده موجود بالفعل في نفس المنتج. اختار اسم لون مختلف.",
  COLOR_REQUIRED:"اكتب اسم اللون — المنتج ده معاه ألوان تانية في نفس المجموعة.",
  BAD_SIZE_NAME:"اسم المقاس فيه رموز غير مسموحة (علامات اقتباس أو \\).", BAD_GROUP:"مفتاح المجموعة غير صالح.",
  BAD_REQUEST:"البيانات كبيرة أو غير صالحة. قلّل عدد الصور أو الوصف."
};

function groupsOf(list){
  const m = new Map();
  list.forEach(p => { if(!m.has(p.group_key)) m.set(p.group_key, []); m.get(p.group_key).push(p); });
  m.forEach(arr => arr.sort((a,b) => (a.sort_order - b.sort_order) || (a.id - b.id)));
  return m;
}
function thumbHtml(p){
  const img = p.image_url || (p.images && p.images[0]) || "";
  if(img) return "<img class='thumb' loading='lazy' alt='' src='"+esc(img)+"'>";
  return "<span class='thumb thumb-e' style='background:"+esc(p.bg_color||"#eee")+"'>"+esc(p.emoji || "🛍️")+"</span>";
}
function stockHtml(p){
  if(p.has_sizes){
    const chips = Object.entries(p.size_stock).map(([k,v]) => "<span class='sz "+(v<=0?"out":v<=3?"low":"")+"'>"+esc(k)+" · "+v+"</span>").join("");
    return "<div class='stockcell'>"+chips+"</div><div class='stock-total'>الإجمالي "+p.stock+"</div>";
  }
  return "<span class='stock-num "+(p.stock<=0?"out":p.stock<=LOW_STOCK?"low":"")+"'>"+p.stock+"</span>";
}
function productMatches(p, q, f){
  if(f === "active" && !p.active) return false;
  if(f === "hidden" && p.active) return false;
  if(f === "low"){
    const low = p.has_sizes ? Object.values(p.size_stock).some(n => n <= 3) : p.stock <= LOW_STOCK;
    if(!low) return false;
  }
  if(q){
    const hay = [p.name_ar, p.name_en, p.color_name, p.category].join(" ").toLocaleLowerCase();
    if(!hay.includes(q)) return false;
  }
  return true;
}
function productRowHtml(p, inGroup){
  const color = p.color_name
    ? "<span class='cswatch'><i style='background:"+esc(p.color_hex || "#d1d5db")+"'></i>"+esc(p.color_name)+"</span>"
    : "<span class='cswatch none'>—</span>";
  return "<tr class='"+(inGroup?"in-group":"")+(p.active?"":" mut")+"'>"
    + "<td><div class='pcell'>"+thumbHtml(p)+"<div class='pname'>"+esc(p.name_ar)+"<small>"+esc(p.name_en)+" · #"+p.id+"</small></div></div></td>"
    + "<td>"+color+"</td>"
    + "<td>"+esc(p.category)+"</td>"
    + "<td><div class='price-cell'><b>"+money(p.price)+"</b>"+(p.discount?"<small>خصم "+esc(p.discount)+"%</small>":"")+"</div></td>"
    + "<td>"+stockHtml(p)+"</td>"
    + "<td><button class='pstate "+(p.active?"on":"off")+"' data-act='toggle' data-id='"+p.id+"' title='اضغط للتبديل'>"+(p.active?"ظاهر":"مخفي")+"</button></td>"
    + "<td><div class='row-actions'>"
      + "<button class='btn ghost' data-act='edit' data-id='"+p.id+"'>تعديل</button>"
      + (inGroup ? "" : "<button class='btn ghost' data-act='addcolor' data-id='"+p.id+"' title='يظهر في المتجر كلون إضافي لنفس المنتج'>＋ لون</button>")
      + "<button class='btn danger' data-act='delete' data-id='"+p.id+"'>حذف</button>"
    + "</div></td></tr>";
}
function renderProducts(){
  const q = $("productSearch").value.trim().toLocaleLowerCase();
  const f = $("productFilter").value;
  const groups = groupsOf(productsCache);
  let html = "", shown = 0;
  groups.forEach(list => {
    const vis = list.filter(p => productMatches(p, q, f));
    if(!vis.length) return;
    shown += vis.length;
    if(list.length > 1){
      const total = list.reduce((a,p) => a + p.stock, 0);
      html += "<tr class='grp-row'><td colspan='7'><div class='grp-head'>🔗 "+esc(list[0].name_ar)
        + "<span class='grp-meta'>"+list.length+" ألوان · إجمالي المخزون "+total+" · يظهر للعميل كمنتج واحد بخيارات ألوان</span>"
        + "<button class='btn ghost' data-act='addcolor' data-id='"+list[list.length-1].id+"'>＋ لون جديد</button></div></td></tr>";
      vis.forEach(p => { html += productRowHtml(p, true); });
    } else {
      html += productRowHtml(vis[0], false);
    }
  });
  $("productsBody").innerHTML = html || "<tr><td colspan='7' class='empty'>"+(productsCache.length ? "مفيش نتائج مطابقة." : "مفيش منتجات. اضغط «منتج جديد» للبداية.")+"</td></tr>";
  $("productsCount").textContent = productsCache.length + " منتج · " + groups.size + " في المتجر";
}
async function loadProducts(){
  const {ok, data} = await api("/api/admin/products");
  if(!ok || !data || !data.ok){ $("productsBody").innerHTML = '<tr><td colspan="7" class="empty">تعذر تحميل المنتجات. جرّب تحديث الصفحة.</td></tr>'; return; }
  productsCache = Array.isArray(data.products) ? data.products : [];
  renderProducts();
}
$("productSearch").addEventListener("input", renderProducts);
$("productFilter").addEventListener("change", renderProducts);

$("productsBody").addEventListener("click", async ev => {
  const btn = ev.target.closest("[data-act]"); if(!btn) return;
  const id = +btn.dataset.id; const p = productsCache.find(x => x.id === id); if(!p) return;
  const act = btn.dataset.act;
  if(act === "edit") return openProductForm(p);
  if(act === "addcolor") return openProductForm(null, p);
  if(act === "toggle"){
    btn.disabled = true;
    const r = await api("/api/admin/products/"+id, {method:"POST", body: JSON.stringify({active: p.active ? 0 : 1})});
    if(!r.ok) toast("تعذر تغيير الحالة", true);
    return loadProducts();
  }
  if(act === "delete"){
    const label = p.name_ar + (p.color_name ? " — " + p.color_name : "");
    if(!confirm("حذف «"+label+"»؟\nلو المنتج موجود في طلبات سابقة هيتخفى بدل ما يتمسح عشان سجل الطلبات.")) return;
    const r = await api("/api/admin/products/"+id, {method:"DELETE"});
    if(!r.ok || !r.data || !r.data.ok) toast("تعذر الحذف", true);
    else toast(r.data.hidden ? "المنتج موجود في طلبات سابقة فاتخفى بدل الحذف." : "تم الحذف.");
    loadProducts();
  }
});

/* ---------- نموذج المنتج ---------- */
function groupOptions(selectedKey, currentId){
  const groups = groupsOf(productsCache);
  let html = "<option value='"+NEW_GROUP+"'>منتج مستقل (بدون ألوان أخرى)</option>";
  groups.forEach((list, key) => {
    const others = list.filter(p => p.id !== currentId);
    if(!others.length) return;   // مجموعة لا يوجد فيها غير هذا المنتج نفسه
    const label = list[0].name_ar + " — " + others.map(p => p.color_name || "بدون لون").join("، ");
    html += "<option value='"+esc(key)+"'"+(key === selectedKey ? " selected" : "")+">ألوان لـ: "+esc(label)+"</option>";
  });
  return html;
}
function setSizeMode(has){
  pform.hasSizes = has;
  $("seg-nosize").classList.toggle("on", !has);
  $("seg-sizes").classList.toggle("on", has);
  $("pfNoSize").hidden = has;
  $("pfSizes").hidden = !has;
  if(has && !pform.sizes.length) pform.sizes = [{k:"S",v:0},{k:"M",v:0},{k:"L",v:0}];
  renderSizeRows();
}
function readSizeRows(){
  return [...$("sizeRows").querySelectorAll(".size-row")].map(r => ({
    k: r.querySelector(".sz-k").value.trim(), v: Math.max(0, parseInt(r.querySelector(".sz-v").value, 10) || 0)
  }));
}
function renderSizeRows(){
  $("sizeRows").innerHTML = pform.sizes.map((s,i) =>
    "<div class='size-row' data-i='"+i+"'><input class='sz-k' value='"+esc(s.k)+"' maxlength='12' placeholder='المقاس'><input class='sz-v' type='number' min='0' value='"+s.v+"'><button type='button' class='x' title='حذف المقاس'>✕</button></div>"
  ).join("") || "<div class='mut'>لسه مفيش مقاسات. اضغط «＋ مقاس» أو اختار إضافة سريعة.</div>";
  updateSizeTotal();
}
function updateSizeTotal(){
  const total = readSizeRows().reduce((a,s) => a + s.v, 0);
  $("sizeTotal").textContent = "إجمالي المخزون: " + total;
}
$("seg-nosize").onclick = () => { if(pform.hasSizes) pform.sizes = readSizeRows(); setSizeMode(false); };
$("seg-sizes").onclick = () => setSizeMode(true);
$("addSizeBtn").onclick = () => { pform.sizes = readSizeRows(); pform.sizes.push({k:"",v:0}); renderSizeRows(); const ins = $("sizeRows").querySelectorAll(".sz-k"); if(ins.length) ins[ins.length-1].focus(); };
$("sizeRows").addEventListener("input", updateSizeTotal);
$("sizeRows").addEventListener("click", ev => {
  const x = ev.target.closest(".x"); if(!x) return;
  pform.sizes = readSizeRows(); pform.sizes.splice(+x.closest(".size-row").dataset.i, 1); renderSizeRows();
});
document.querySelectorAll(".chipbtn[data-preset]").forEach(b => b.onclick = () => {
  const cur = readSizeRows(); const have = new Set(cur.map(s => s.k));
  b.dataset.preset.split(",").forEach(k => { if(!have.has(k)) cur.push({k, v:0}); });
  pform.sizes = cur.filter(s => s.k || s.v); renderSizeRows();
});

function renderImages(){
  $("imgGrid").innerHTML = pform.images.map((u,i) =>
    "<div class='img-item' data-i='"+i+"'><img src='"+esc(u)+"' alt=''>"
    + (i===0 ? "<span class='main-tag'>رئيسية</span>" : "")
    + "<div class='ops'>"+(i===0 ? "<span></span>" : "<button type='button' class='star' title='اجعلها الرئيسية'>★</button>")+"<button type='button' class='del' title='حذف الصورة'>✕</button></div></div>"
  ).join("") || "<div class='img-empty'>لسه مفيش صور لهذا اللون. أضف رابطًا أو ارفع صورًا.</div>";
}
$("imgGrid").addEventListener("click", ev => {
  const item = ev.target.closest(".img-item"); if(!item) return; const i = +item.dataset.i;
  if(ev.target.closest(".del")) pform.images.splice(i, 1);
  else if(ev.target.closest(".star")) pform.images.unshift(pform.images.splice(i, 1)[0]);
  else return;
  renderImages();
});
$("pf-img-add").onclick = () => {
  const urls = $("pf-img-url").value.split(/[\s,]+/).map(x => x.trim()).filter(x => /^https?:\/\//i.test(x) || x.startsWith("/"));
  if(!urls.length){ $("pf-upload-msg").textContent = "الصق رابط صورة صحيح (https://…)"; return; }
  urls.forEach(u => { if(!pform.images.includes(u)) pform.images.push(u); });
  $("pf-img-url").value = ""; $("pf-upload-msg").textContent = ""; renderImages();
};
$("pf-img-files").onchange = async ev => {
  const files = [...ev.target.files]; ev.target.value = ""; if(!files.length) return;
  const msg = $("pf-upload-msg"); let done = 0;
  for(const file of files){
    msg.textContent = "جاري رفع " + (done+1) + " / " + files.length + "…";
    try{
      const fd = new FormData(); fd.append("file", file);
      const res = await fetch("/api/admin/upload", {method:"POST", body: fd}); const d = await res.json();
      if(res.ok && d.ok && d.url){ pform.images.push(d.url); done++; renderImages(); }
      else { msg.textContent = d.error === "R2_NOT_CONFIGURED" ? "رفع الصور غير مفعّل (R2 binding باسم IMAGES). استخدم الروابط." : "تعذر رفع: " + (d.error || "خطأ"); return; }
    }catch(e){ msg.textContent = "خطأ في الشبكة أثناء الرفع."; return; }
  }
  msg.textContent = "تم رفع " + done + " صورة ✓";
};

function updatePriceHint(){
  const price = parseInt($("pf-price").value, 10) || 0, d = parseInt($("pf-disc").value, 10) || 0;
  const hint = $("pf-price-hint");
  if(price > 0 && d > 0 && d < 95){
    const paid = Math.round(price * (100-d) / 100);
    hint.textContent = "سعر المنتج قبل الخصم: " + money(price) + " — العميل سيدفع: " + money(paid) + " بعد خصم " + d + "%";
  } else hint.textContent = price > 0 ? "العميل هيشوف: " + money(price) : "";
}
$("pf-price").addEventListener("input", updatePriceHint);
$("pf-disc").addEventListener("input", updatePriceHint);
$("pf-hex").addEventListener("input", () => { pform.hexOn = true; $("pf-hex").style.opacity = 1; });
$("pf-hex-clear").onclick = () => { pform.hexOn = false; $("pf-hex").style.opacity = .35; };

/** p = منتج للتعديل | addTo = منتج أساسي لإضافة لون جديد له */
function openProductForm(p, addTo){
  editingProductId = p ? p.id : null;
  const src = p || addTo || null;
  pform = {hasSizes:false, sizes:[], images:[], hexOn:false, baseRow: addTo || null, originalGroup: p ? p.group_key : null};

  $("pf-ar").value = src ? src.name_ar : "";
  $("pf-en").value = src ? src.name_en : "";
  $("pf-cat").value = src ? src.category : "";
  $("pf-price").value = src ? src.price : "";
  $("pf-disc").value = src ? src.discount : 0;
  $("pf-emoji").value = src ? src.emoji : "🛍️";
  $("pf-bg").value = src && /^#[0-9a-f]{6}$/i.test(src.bg_color) ? src.bg_color : "#e8e1d8";
  $("pf-desc-ar").value = src ? src.description_ar : "";
  $("pf-desc-en").value = src ? src.description_en : "";
  $("pf-sort").value = p ? p.sort_order : (addTo ? (productsCache.filter(x => x.group_key === addTo.group_key).length) : 0);
  $("pf-active").checked = p ? !!p.active : true;
  $("pf-color").value = p ? p.color_name : "";
  const hexOk = p && /^#[0-9a-f]{6}$/i.test(p.color_hex || "");
  pform.hexOn = !!hexOk; $("pf-hex").value = hexOk ? p.color_hex : "#c9a35a"; $("pf-hex").style.opacity = hexOk ? 1 : .35;

  // المقاسات والمخزون
  if(src && src.has_sizes){
    pform.sizes = Object.entries(src.size_stock).map(([k,v]) => ({k, v: p ? v : 0}));
    $("pf-stock").value = 0;
    setSizeMode(true);
  } else {
    $("pf-stock").value = p ? p.stock : 0;
    setSizeMode(false);
  }
  pform.images = p ? [...new Set([...(p.image_url ? [p.image_url] : []), ...(p.images || [])])] : [];
  renderImages();
  $("pf-img-url").value = ""; $("pf-upload-msg").textContent = "";

  // المجموعة
  const curKey = addTo ? addTo.group_key : (p ? p.group_key : NEW_GROUP);
  $("pf-group").innerHTML = groupOptions(curKey, p ? p.id : 0);
  $("pf-group").value = [...$("pf-group").options].some(o => o.value === curKey) ? curKey : NEW_GROUP;

  // سياق + اسم لون المنتج الأصلي لو ناقص
  const ctx = $("pfContext"), baseBox = $("pfBaseColorBox");
  baseBox.hidden = true; $("pf-base-color").value = "";
  if(addTo){
    ctx.hidden = false;
    ctx.innerHTML = "➕ إضافة لون جديد لـ <b>"+esc(addTo.name_ar)+"</b> — هيبقى منتج مستقل في الداشبورد (سعر/مقاسات/مخزون/صور خاصة بيه)، وفي المتجر هيظهر كخيار لون جنب باقي الألوان. تم نسخ البيانات من المنتج الأصلي؛ عدّل اللي يخص اللون ده.";
    if(!addTo.color_name){
      baseBox.hidden = false;
      $("pfBaseColorLbl").textContent = "المنتج الأصلي «"+addTo.name_ar+"» ما لهوش اسم لون. اكتب اسم لونه (مثال: أبيض) عشان يتميّز في المتجر:";
    }
  } else if(p){
    const mates = productsCache.filter(x => x.group_key === p.group_key && x.id !== p.id);
    ctx.hidden = !mates.length;
    if(mates.length) ctx.innerHTML = "🔗 المنتج ده بيظهر في المتجر مع: " + mates.map(m => "<b>"+esc(m.color_name || "بدون لون")+"</b>").join("، ");
  } else ctx.hidden = true;

  $("productFormTitle").textContent = p ? "تعديل: " + p.name_ar + (p.color_name ? " — " + p.color_name : "") : (addTo ? "لون جديد" : "منتج جديد");
  $("productMsg").textContent = ""; $("productMsg").className = "msg";
  updatePriceHint();
  $("productForm").hidden = false;
  $("productForm").scrollIntoView({behavior:"smooth", block:"start"});
  setTimeout(() => (addTo ? $("pf-color") : $("pf-ar")).focus({preventScroll:true}), 250);
}
$("newProductBtn").onclick = () => openProductForm(null);
const closeProductForm = () => { $("productForm").hidden = true; editingProductId = null; };
$("cancelProductBtn").onclick = closeProductForm;
$("cancelProductBtn2").onclick = closeProductForm;

function formError(text){ $("productMsg").textContent = text; $("productMsg").className = "msg err"; }

$("saveProductBtn").onclick = async () => {
  const btn = $("saveProductBtn");
  const color_name = $("pf-color").value.trim();
  const sizes = pform.hasSizes ? readSizeRows().filter(s => s.k || s.v) : [];
  if(pform.hasSizes){
    if(sizes.some(s => !s.k)) return formError("اكتب اسم لكل مقاس أو احذف الصف الفارغ.");
    if(sizes.some(s => /["\\]/.test(s.k))) return formError(PRODUCT_ERRORS.BAD_SIZE_NAME);
    const names = sizes.map(s => s.k.toLowerCase());
    if(new Set(names).size !== names.length) return formError("في مقاس متكرر. كل مقاس يظهر مرة واحدة.");
    if(!sizes.length) return formError("أضف مقاسًا واحدًا على الأقل أو اختار «بدون مقاسات».");
  }
  let group = $("pf-group").value;
  let group_key;
  if(group === NEW_GROUP){
    // منتج مستقل: لو كان جوه مجموعة فيها غيره (تعديل) ننقله لمجموعة جديدة
    const wasShared = editingProductId && productsCache.some(x => x.group_key === pform.originalGroup && x.id !== editingProductId);
    group_key = wasShared ? newKey() : (editingProductId ? pform.originalGroup : undefined);
  } else group_key = group;

  const body = {
    name_ar: $("pf-ar").value.trim(), name_en: $("pf-en").value.trim(), category: $("pf-cat").value.trim(),
    price: parseInt($("pf-price").value, 10), discount: parseInt($("pf-disc").value, 10) || 0,
    emoji: $("pf-emoji").value.trim() || "🛍️", bg_color: $("pf-bg").value,
    description_ar: $("pf-desc-ar").value.trim(), description_en: $("pf-desc-en").value.trim(),
    sort_order: parseInt($("pf-sort").value, 10) || 0, active: $("pf-active").checked ? 1 : 0,
    color_name, color_hex: pform.hexOn && color_name ? $("pf-hex").value : "",
    images: pform.images, image_url: pform.images[0] || "",
    size_stock: pform.hasSizes ? Object.fromEntries(sizes.map(s => [s.k, s.v])) : {},
    stock: pform.hasSizes ? sizes.reduce((a,s) => a + s.v, 0) : Math.max(0, parseInt($("pf-stock").value, 10) || 0)
  };
  if(group_key) body.group_key = group_key;
  if(!body.name_ar || !body.name_en || !body.category) return formError(PRODUCT_ERRORS.MISSING_FIELDS);
  if(!body.price || body.price < 1) return formError(PRODUCT_ERRORS.BAD_PRICE);

  // لو بنضيف لون لمنتج أصلي بلا اسم لون: لازم نسمّي الأصلي الأول
  const base = pform.baseRow;
  let baseColor = "";
  if(base && !base.color_name){
    baseColor = $("pf-base-color").value.trim();
    if(!baseColor) return formError("اكتب اسم لون المنتج الأصلي أولاً.");
    if(!color_name) return formError("اكتب اسم اللون الجديد.");
    if(baseColor.toLowerCase() === color_name.toLowerCase()) return formError("اسم لون المنتج الأصلي لازم يختلف عن اللون الجديد.");
  }
  if(group_key && group !== NEW_GROUP && !color_name) return formError(PRODUCT_ERRORS.COLOR_REQUIRED);

  btn.disabled = true; $("productMsg").className = "msg"; $("productMsg").textContent = "جاري الحفظ…";
  try{
    if(baseColor){
      const rb = await api("/api/admin/products/"+base.id, {method:"POST", body: JSON.stringify({color_name: baseColor})});
      if(!rb.ok || !rb.data || !rb.data.ok) return formError(PRODUCT_ERRORS[rb.data && rb.data.error] || "تعذر تسمية لون المنتج الأصلي.");
    }
    const path = editingProductId ? "/api/admin/products/"+editingProductId : "/api/admin/products";
    const {ok, data} = await api(path, {method:"POST", body: JSON.stringify(body)});
    if(!ok || !data || !data.ok) return formError(PRODUCT_ERRORS[data && data.error] || "حصل خطأ، جرّب تاني.");
    const wasEdit = !!editingProductId;
    closeProductForm();
    toast(wasEdit ? "تم حفظ التعديلات ✓" : "تمت الإضافة ✓");
    await loadProducts();
  } finally { btn.disabled = false; }
};

// استيراد المنتجات الجاهزة من catalog.js (بيتخطى أي منتج موجود بنفس الاسم الإنجليزي)
$("importCatalogBtn").onclick = async () => {
  const msg = $("importMsg");
  if(!window.CATALOG || !CATALOG.length){ msg.className = "msg err"; msg.textContent = "ملف catalog.js مش متحمّل."; return; }
  const cur = await api("/api/admin/products");
  if(!cur.ok || !cur.data || !cur.data.ok){ msg.className = "msg err"; msg.textContent = "مقدرتش أجيب المنتجات الحالية."; return; }
  const have = new Set((cur.data.products || []).map(p => String(p.name_en || "").trim().toLowerCase()));
  const todo = CATALOG.filter(x => !have.has(x.en.trim().toLowerCase()));
  if(!todo.length){ msg.className = "msg ok"; msg.textContent = "كل المنتجات الجاهزة موجودة بالفعل."; return; }
  if(!confirm("هيتضاف "+todo.length+" منتج جديد. تكمل؟")) return;
  const btn = $("importCatalogBtn"); btn.disabled = true;
  let added = 0, failed = 0;
  for(const x of todo){
    msg.className = "msg"; msg.textContent = "جاري الإضافة... "+(added+failed+1)+" / "+todo.length;
    const r = await api("/api/admin/products", {method:"POST", body: JSON.stringify({
      name_ar:x.ar, name_en:x.en, category:x.c, price:x.p, discount:x.d, emoji:x.e, bg_color:x.bg,
      stock:20, images:x.img ? [x.img] : [], image_url:x.img || ""
    })});
    if(r.ok && r.data && r.data.ok) added++; else failed++;
  }
  btn.disabled = false;
  msg.className = failed ? "msg err" : "msg ok";
  msg.textContent = "تم إضافة "+added+" منتج" + (failed ? " — وفشل "+failed+"." : ".");
  loadProducts();
};

// ---------- كوبونات الخصم ----------
const dateInputMs = id => { const v=$(id).value; return v ? new Date(v).getTime() : null; };
async function loadCoupons(){
  const {ok,data}=await api("/api/admin/coupons");
  if(!ok || !data || !data.ok){ $("couponsBody").innerHTML='<tr><td colspan="8" class="empty">تعذر تحميل الكوبونات</td></tr>'; return; }
  $("couponsBody").innerHTML=(data.coupons||[]).map(c=>{
    const discount=c.discount_type==="percent" ? c.discount_value+"%" : money(c.discount_value);
    const uses=c.usage_limit==null ? c.uses_count+" / ∞" : c.uses_count+" / "+c.usage_limit;
    const validity=(c.starts_at?dt(c.starts_at):"فوري")+" — "+(c.ends_at?dt(c.ends_at):"بدون انتهاء");
    return `<tr><td><strong style="letter-spacing:1px">${esc(c.code)}</strong></td><td>${discount}</td><td>${money(c.min_order)}</td><td>${uses}</td><td>${money(c.total_discount)}</td><td>${esc(validity)}</td><td>${c.active?"<span class='badge st-delivered'>مفعّل</span>":"<span class='badge st-cancelled'>متوقف</span>"}</td><td><button class="btn ghost coupon-edit" data-id="${c.id}">تعديل</button> <button class="btn ghost coupon-toggle" data-id="${c.id}" data-active="${c.active}">${c.active?"إيقاف":"تفعيل"}</button>${+c.uses_count===0?` <button class="btn danger coupon-delete" data-id="${c.id}">حذف</button>`:""}</td></tr>`;
  }).join("") || '<tr><td colspan="8" class="empty">لسه مفيش كوبونات. أنشئ أول كوبون من النموذج بالأعلى.</td></tr>';
  $("couponsBody").querySelectorAll(".coupon-edit").forEach(b=>b.onclick=()=>{const c=(data.coupons||[]).find(x=>String(x.id)===b.dataset.id);if(!c)return;editingCouponId=c.id;$("cp-code").value=c.code;$("cp-type").value=c.discount_type;$("cp-value").value=c.discount_value;$("cp-min").value=c.min_order;$("cp-max").value=c.max_discount??"";$("cp-limit").value=c.usage_limit??"";$("cp-user-limit").value=c.per_user_limit||1;$("cp-start").value=c.starts_at?new Date(c.starts_at - new Date(c.starts_at).getTimezoneOffset()*60000).toISOString().slice(0,16):"";$("cp-end").value=c.ends_at?new Date(c.ends_at - new Date(c.ends_at).getTimezoneOffset()*60000).toISOString().slice(0,16):"";$("createCoupon").textContent="حفظ تعديل الكوبون";$("cancelCouponEdit").hidden=false;$("couponMsg").textContent="تعديل الكوبون: "+c.code;window.scrollTo({top:0,behavior:"smooth"})});
  $("couponsBody").querySelectorAll(".coupon-toggle").forEach(b=>b.onclick=async()=>{const r=await api("/api/admin/coupons/"+b.dataset.id,{method:"POST",body:JSON.stringify({active:b.dataset.active!=="1"})});if(!r.ok)alert("تعذر تحديث الكوبون");loadCoupons();});
  $("couponsBody").querySelectorAll(".coupon-delete").forEach(b=>b.onclick=async()=>{if(!confirm("حذف الكوبون نهائيًا؟"))return;const r=await api("/api/admin/coupons/"+b.dataset.id,{method:"DELETE"});if(!r.ok)alert("تعذر حذف الكوبون");loadCoupons();});
}
let editingCouponId=null;
function resetCouponEditor(){editingCouponId=null;$("cp-code").value="";$("cp-value").value=15;$("cp-min").value=0;$("cp-max").value="";$("cp-limit").value="";$("cp-user-limit").value=1;$("cp-start").value="";$("cp-end").value="";$("createCoupon").textContent="إنشاء الكوبون";$("cancelCouponEdit").hidden=true;$("couponMsg").textContent=""}
$("cancelCouponEdit").onclick=resetCouponEditor;
$("createCoupon").onclick=async()=>{
 const msg=$("couponMsg"),code=$("cp-code").value.trim().toUpperCase();
 const body={code,discount_type:$("cp-type").value,discount_value:+$("cp-value").value,min_order:+$("cp-min").value||0,max_discount:$("cp-max").value||null,usage_limit:$("cp-limit").value||null,per_user_limit:+$("cp-user-limit").value||1,starts_at:dateInputMs("cp-start")?new Date(dateInputMs("cp-start")).toISOString():null,ends_at:dateInputMs("cp-end")?new Date(dateInputMs("cp-end")).toISOString():null};
 if(!body.code||!body.discount_value){msg.className="msg err";msg.textContent="اكتب كود وقيمة خصم صحيحة.";return}
 const path=editingCouponId?"/api/admin/coupons/"+editingCouponId:"/api/admin/coupons";
 const r=await api(path,{method:"POST",body:JSON.stringify(body)});
 if(!r.ok||!r.data||!r.data.ok){const errors={CODE_EXISTS:"الكود ده مستخدم بالفعل.",INVALID_CODE:"الكود من 3 إلى 32 حرفًا/رقمًا بدون مسافات.",INVALID_VALUE:"قيمة الخصم غير صحيحة.",INVALID_DATES:"راجع تاريخ البداية والنهاية.",INVALID_DATA:"راجع بيانات الكوبون."};msg.className="msg err";msg.textContent=errors[r.data&&r.data.error]||"حصل خطأ أثناء حفظ الكوبون.";return}
 msg.className="msg ok";msg.textContent=editingCouponId?"تم تحديث الكوبون بنجاح.":"تم إنشاء الكوبون بنجاح.";resetCouponEditor();loadCoupons();
};
$("refreshCoupons").onclick=loadCoupons;

// ---------- المستخدمين ----------
async function loadUsers(){
 const q=$("userSearch")?.value.trim()||"",qs=new URLSearchParams({page:String(usersPage)});if(q)qs.set('q',q);
 const {ok,data}=await api('/api/admin/users?'+qs.toString());if(!ok||!data?.ok){$('usersBody').innerHTML='<tr><td colspan="7" class="empty">تعذر تحميل العملاء.</td></tr>';return}
 usersCache=data.users||[];$('usersMeta').textContent=`${data.total} حساب · صفحة ${data.page} من ${data.pages}`;$('usersPrev').disabled=data.page<=1;$('usersNext').disabled=data.page>=data.pages;
 $('usersBody').innerHTML=usersCache.map(u=>{const isMe=ME&&ME.id===u.id;return `<tr><td><strong>${esc(u.customer_name||'عميل بدون اسم')}</strong><div class="mut">${esc(u.id)} ${isMe?'(أنت)':''}</div></td><td dir="ltr">${esc(u.phone||'—')}</td><td class="mut">${dt(u.created_at)}</td><td>${u.orders_count}</td><td>${money(u.total_spent)}</td><td>${u.is_admin?'<span class="badge st-delivered">أدمن</span>':'عميل'}</td><td class="row-actions"><button class="btn ghost customer-details" data-id="${esc(u.id)}">الملف</button><button class="btn ghost toggle-admin" data-id="${esc(u.id)}" data-cur="${u.is_admin}" ${isMe&&u.is_admin?'disabled':''}>${u.is_admin?'إلغاء الأدمن':'تعيين أدمن'}</button><button class="btn danger del-user" data-id="${esc(u.id)}" ${isMe?'disabled':''}>حذف</button></td></tr>`}).join('')||'<tr><td colspan="7" class="empty">لا يوجد عملاء مطابقون.</td></tr>';
 $('usersBody').querySelectorAll('.customer-details').forEach(b=>b.onclick=async()=>{const r=await api('/api/admin/customers/'+encodeURIComponent(b.dataset.id));if(!r.ok||!r.data?.ok){toast('تعذر تحميل ملف العميل',true);return}const d=r.data;const ord=(d.orders||[]).map(o=>`#${o.id} · ${money(o.total)} · ${STATUS_LABEL[o.status]||o.status} · ${dt(o.created_at)}`).join('\n')||'لا توجد طلبات';const addr=(d.addresses||[]).map(a=>`${a.label}: ${a.address} — ${a.phone}`).join('\n')||'لا توجد عناوين محفوظة';alert(`العميل: ${d.user.customer_name||'—'}\nالهاتف: ${d.user.phone||'—'}\nتاريخ التسجيل: ${dt(d.user.created_at)}\n\nالعناوين:\n${addr}\n\nآخر الطلبات:\n${ord}`)});
 $('usersBody').querySelectorAll('.toggle-admin').forEach(btn=>btn.onclick=async()=>{const next=btn.dataset.cur==='1'?0:1;if(!confirm(next?'تعيين هذا الحساب كأدمن؟':'إلغاء صلاحية الأدمن؟'))return;const r=await api('/api/admin/users/'+btn.dataset.id,{method:'POST',body:JSON.stringify({is_admin:next})});if(!r.ok||!r.data?.ok){alert(r.data?.error==='CANNOT_REMOVE_LAST_ADMIN'?'لا يمكن إزالة صلاحية آخر أدمن.':r.data?.error||'حدث خطأ');return}toast('تم تحديث الصلاحيات');loadUsers()});
 $('usersBody').querySelectorAll('.del-user').forEach(btn=>btn.onclick=async()=>{if(!confirm('حذف الحساب؟ لا يمكن التراجع عن هذه العملية.'))return;const r=await api('/api/admin/users/'+btn.dataset.id,{method:'DELETE'});if(!r.ok||!r.data?.ok){alert(r.data?.error==='CANNOT_DELETE_LAST_ADMIN'?'لا يمكن حذف آخر أدمن.':r.data?.error||'تعذر الحذف');return}loadUsers()});
}
// CSV export helper: UTF-8 BOM for Excel Arabic compatibility.
function exportCSV(filename,rows){if(!rows||!rows.length){toast('لا توجد بيانات للتصدير',true);return}const safe=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="\'"+s;return '"'+s.replace(/"/g,'""')+'"'},cols=Object.keys(rows[0]),csv=[cols.map(safe).join(','),...rows.map(r=>cols.map(k=>safe(r[k])).join(','))].join('\r\n');const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)}
async function fetchAllPages(path){let page=1,pages=1,all=[];do{const sep=path.includes('?')?'&':'?';const r=await api(path+sep+'page='+page);if(!r.ok||!r.data?.ok)throw new Error('تعذر تحميل البيانات');const arr=r.data.orders||r.data.users||r.data.reviews||[];all.push(...arr);pages=Number(r.data.pages||1);page++}while(page<=pages&&page<=100);return all}

async function loadInventory(){const r=await api('/api/admin/inventory');if(!r.ok||!r.data?.ok){toast('تعذر تحميل المخزون — تأكد من تنفيذ ترحيل قاعدة البيانات',true);return}inventoryCache=r.data.products||[];$('invProduct').innerHTML=inventoryCache.map(p=>`<option value="${p.id}">${esc(p.name_ar)} ${p.color_name?'— '+esc(p.color_name):''} (#${p.id})</option>`).join('');$('inventoryBody').innerHTML=inventoryCache.map(p=>{let m={};try{m=JSON.parse(p.size_stock||'{}')}catch{}const sizes=Object.entries(m).map(([k,v])=>`${esc(k)}: ${v}`).join(' · ')||'—';return `<tr><td>${esc(p.name_ar)}</td><td>${esc(p.color_name||'—')}</td><td><b>${p.stock}</b></td><td>${sizes}</td><td>${p.active?'ظاهر':'مخفي'}</td></tr>`}).join('')||'<tr><td colspan="5" class="empty">لا توجد منتجات.</td></tr>';$('inventoryLogs').innerHTML=(r.data.logs||[]).map(x=>`<tr><td>${esc(x.name_ar||'منتج محذوف')} ${esc(x.color_name||'')}</td><td><b style="color:${x.delta>0?'var(--ok)':'var(--err)'}">${x.delta>0?'+':''}${x.delta}</b></td><td>${esc(x.size||'عام')}</td><td>${esc(x.note||'—')}</td><td>${dt(x.created_at)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">لا توجد حركات مسجلة.</td></tr>'}
async function loadReviews(){const q=$('reviewSearch').value.trim(),qs=new URLSearchParams({page:String(reviewsPage)});if(q)qs.set('q',q);const r=await api('/api/admin/reviews?'+qs);if(!r.ok||!r.data?.ok){$('reviewsBody').innerHTML='<tr><td colspan="6" class="empty">تعذر تحميل التقييمات.</td></tr>';return}reviewsCache=r.data.reviews||[];$('reviewsMeta').textContent=`${r.data.total} تقييم · صفحة ${r.data.page} من ${r.data.pages}`;$('reviewsPrev').disabled=r.data.page<=1;$('reviewsNext').disabled=r.data.page>=r.data.pages;$('reviewsBody').innerHTML=reviewsCache.map(x=>`<tr><td>${esc(x.name_ar)} ${esc(x.color_name||'')}</td><td>${esc(x.customer_name||x.phone||x.user_id)}</td><td>${'★'.repeat(x.rating)}${'☆'.repeat(5-x.rating)}</td><td>${esc(x.comment||'—')}</td><td>${dt(x.created_at)}</td><td><button class="btn danger review-delete" data-id="${x.id}">حذف</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">لا توجد تقييمات.</td></tr>';$('reviewsBody').querySelectorAll('.review-delete').forEach(b=>b.onclick=async()=>{if(!confirm('حذف التقييم نهائياً؟'))return;const z=await api('/api/admin/reviews',{method:'POST',body:JSON.stringify({id:+b.dataset.id})});if(!z.ok||!z.data?.ok){toast('تعذر حذف التقييم',true);return}toast('تم حذف التقييم');loadReviews()})}
async function loadCarts(){const r=await api('/api/admin/abandoned-carts');if(!r.ok||!r.data?.ok){$('cartsBody').innerHTML='<tr><td colspan="6" class="empty">تعذر تحميل السلات.</td></tr>';return}$('cartsBody').innerHTML=(r.data.carts||[]).map(c=>{let phone=String(c.phone||'').replace(/\D/g,'');if(phone.startsWith('0'))phone='20'+phone.slice(1);else if(!phone.startsWith('20'))phone='20'+phone;const msg=encodeURIComponent('أهلاً بك من MAISON NOIR، لاحظنا وجود منتجات في سلتك. يسعدنا مساعدتك إذا احتجت أي استفسار.');return `<tr><td>${esc(c.customer_name||c.user_id)}</td><td dir="ltr">${esc(c.phone||'—')}</td><td>${c.items_count}</td><td>${dt(c.updated_at)}</td><td>${c.recovered_at?'تم الاسترداد':'متروكة'}</td><td>${phone?`<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${msg}">تواصل يدوياً</a>`:'—'}</td></tr>`}).join('')||'<tr><td colspan="6" class="empty">لا توجد سلات متروكة مسجلة.</td></tr>'}
async function loadModeration(){const [v,p]=await Promise.all([api('/api/admin/violations'),api('/api/admin/banned-patterns')]);$('violationsBody').innerHTML=v.ok&&v.data?.ok?(v.data.violations||[]).map(x=>`<tr><td>${esc(x.user_id)}</td><td>${esc(x.original_text)}</td><td>${esc(x.violation_type)}</td><td>${esc(x.status)}</td><td>${dt(x.created_at)}</td><td><div class="row-actions"><button class="btn ghost vio-close" data-id="${x.id}">إغلاق</button><button class="btn ghost vio-unban" data-id="${x.id}">فك الحظر</button><button class="btn danger vio-extend" data-id="${x.id}">تمديد 7 أيام</button></div></td></tr>`).join('')||'<tr><td colspan="6" class="empty">لا توجد مخالفات.</td></tr>':'<tr><td colspan="6" class="empty">تعذر تحميل المخالفات.</td></tr>';$('violationsBody').querySelectorAll('.vio-close,.vio-unban,.vio-extend').forEach(b=>b.onclick=async()=>{const action=b.classList.contains('vio-close')?'close':b.classList.contains('vio-unban')?'unban':'extend_ban';const r=await api('/api/admin/violations',{method:'POST',body:JSON.stringify({id:+b.dataset.id,action,days:7})});if(!r.ok||!r.data?.ok){toast('تعذر تنفيذ الإجراء',true);return}loadModeration()});$('patternsBody').innerHTML=p.ok&&p.data?.ok?(p.data.patterns||[]).map(x=>`<tr><td>${esc(x.pattern)}</td><td>${esc(x.note||'—')}</td><td>${x.active?'مفعّل':'متوقف'}</td><td><div class="row-actions"><button class="btn ghost pattern-toggle" data-id="${x.id}" data-active="${x.active}">${x.active?'إيقاف':'تفعيل'}</button><button class="btn danger pattern-delete" data-id="${x.id}">حذف</button></div></td></tr>`).join('')||'<tr><td colspan="4" class="empty">لا توجد كلمات محظورة مضافة.</td></tr>':'<tr><td colspan="4" class="empty">تعذر تحميل القائمة.</td></tr>';$('patternsBody').querySelectorAll('.pattern-toggle').forEach(b=>b.onclick=async()=>{await api('/api/admin/banned-patterns',{method:'PUT',body:JSON.stringify({id:+b.dataset.id,active:b.dataset.active!=='1'})});loadModeration()});$('patternsBody').querySelectorAll('.pattern-delete').forEach(b=>b.onclick=async()=>{if(!confirm('حذف النمط؟'))return;await api('/api/admin/banned-patterns',{method:'DELETE',body:JSON.stringify({id:+b.dataset.id})});loadModeration()})}
async function loadReports(){const r=await api('/api/admin/stats');if(!r.ok||!r.data?.ok)return;const d=r.data;$('reportCards').innerHTML=[['إيراد الطلبات المسجلة',money(d.revenue)],['إيراد الطلبات المسلّمة',money(d.delivered_revenue)],['طلبات قيد التنفيذ',d.pending_orders],['طلبات ملغاة',d.cancelled_orders],['متوسط الطلب المسلّم',money(d.average_order)],['عدد العملاء',d.users_count]].map(x=>`<div class="card"><div class="v">${x[1]}</div><div class="l">${x[0]}</div></div>`).join('')}
async function loadSettings(){const [r,pub]=await Promise.all([api('/api/admin/settings'),api('/api/shipping')]);if(!r.ok||!r.data?.ok){$('settingsMsg').textContent='تعذر تحميل الإعدادات. تأكد من تنفيذ ترحيل قاعدة البيانات.';$('settingsMsg').className='msg err';return}const x=r.data.settings;$('setWhatsapp').value=x.whatsapp_number||'';$('setPhone').value=x.store_phone||'';$('setEmail').value=x.store_email||'';$('setFreeOver').value=x.free_shipping_over||1000;$('setDeliveryMin').value=x.delivery_min_days||2;$('setDeliveryMax').value=x.delivery_max_days||5;let rates=pub.data?.governorates||{};try{if(x.shipping_rates)rates={...rates,...JSON.parse(x.shipping_rates)}}catch{};$('shippingRatesEditor').innerHTML=Object.entries(rates).map(([gov,fee])=>`<div><label>${esc(gov)} (ج.م)</label><input type="number" min="0" max="5000" step="1" data-shipping-rate="${esc(gov)}" value="${Number(fee)||0}"></div>`).join('');$('policyShipping').value=x.policy_shipping||'نوفر التوصيل إلى محافظات مصر. تُحسب رسوم الشحن حسب المحافظة، ويكون الشحن مجانياً عند بلوغ حد الشحن المجاني المحدد في المتجر.';$('policyExchange').value=x.policy_exchange||'للاستبدال أو الاسترجاع، يرجى التواصل مع خدمة العملاء قبل إرسال المنتج لتأكيد الأهلية والإجراءات.';$('policyPrivacy').value=x.policy_privacy||'نستخدم بيانات الحساب ورقم الهاتف وعناوين التوصيل ومعلومات الطلب لتشغيل المتجر وتأكيد الطلبات وتوصيل المنتجات وتقديم الدعم.';$('policyTerms').value=x.policy_terms||'تخضع الطلبات لتوافر المنتجات والمقاسات والمخزون، ويتم تأكيد السعر النهائي ورسوم الشحن عند إتمام الطلب.';$('settingsMsg').textContent='تم تحميل الإعدادات المحفوظة.';$('settingsMsg').className='msg ok'}
async function loadActivity(){const r=await api('/api/admin/activity');if(!r.ok||!r.data?.ok){$('activityBody').innerHTML='<tr><td colspan="5" class="empty">تعذر تحميل سجل النشاط.</td></tr>';return}$('activityBody').innerHTML=(r.data.activity||[]).map(x=>`<tr><td>${esc(x.admin_id)}</td><td>${esc(x.action)}</td><td>${esc(x.entity_type)} #${esc(x.entity_id||'')}</td><td>${esc(x.details||'')}</td><td>${dt(x.created_at)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">لا توجد حركات مسجلة حتى الآن.</td></tr>'}

// ---------- تبويبات ----------
document.querySelectorAll(".tab").forEach(tab => {
  tab.setAttribute("aria-controls", "view-" + tab.dataset.view);
  tab.setAttribute("aria-current", tab.classList.contains("on") ? "page" : "false");
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(x => { x.classList.remove("on"); x.setAttribute("aria-current", "false"); });
    document.querySelectorAll(".view").forEach(x => x.classList.remove("on"));
    tab.classList.add("on");
    tab.setAttribute("aria-current", "page");
    $("view-"+tab.dataset.view).classList.add("on");
    const pageTitle = $("view-"+tab.dataset.view)?.querySelector("h1")?.textContent?.trim();
    const workspaceTitle = document.querySelector(".workspace-bar strong");
    if (workspaceTitle && pageTitle) workspaceTitle.textContent = pageTitle;
    if(tab.dataset.view === "overview") loadOverview();
    if(tab.dataset.view === "orders") loadOrders();
    if(tab.dataset.view === "products") loadProducts();
    if(tab.dataset.view === "coupons") loadCoupons();
    if(tab.dataset.view === "users") loadUsers();
    if(tab.dataset.view === "inventory") loadInventory();
    if(tab.dataset.view === "reviews") loadReviews();
    if(tab.dataset.view === "marketing") loadCarts();
    if(tab.dataset.view === "moderation") loadModeration();
    if(tab.dataset.view === "reports") loadReports();
    if(tab.dataset.view === "activity") loadActivity();
    if(tab.dataset.view === "settings") loadSettings();
  };
});
$("refreshOrders").onclick = loadOrders;
$("orderSearch").oninput=()=>{ordersPage=1;loadOrders()};$("ordersPrev").onclick=()=>{ordersPage=Math.max(1,ordersPage-1);loadOrders()};$("ordersNext").onclick=()=>{ordersPage++;loadOrders()};
$("refreshUsers").onclick=loadUsers;$("userSearch").oninput=()=>{usersPage=1;loadUsers()};$("usersPrev").onclick=()=>{usersPage=Math.max(1,usersPage-1);loadUsers()};$("usersNext").onclick=()=>{usersPage++;loadUsers()};
$("refreshInventory").onclick=loadInventory;$("saveInventory").onclick=async()=>{const body={product_id:+$("invProduct").value,delta:+$("invDelta").value,size:$("invSize").value.trim(),note:$("invNote").value.trim()};if(!body.product_id||!Number.isInteger(body.delta)||!body.delta){$("inventoryMsg").textContent="أدخل منتجاً وتغيير كمية صحيحاً.";return}const r=await api('/api/admin/inventory',{method:'POST',body:JSON.stringify(body)});$("inventoryMsg").textContent=r.ok&&r.data?.ok?'تم حفظ حركة المخزون.':r.data?.error==='INSUFFICIENT_STOCK'?'الكمية لا تسمح بهذا الخصم.':'تعذر حفظ الحركة. تأكد من ترحيل قاعدة البيانات.';$("inventoryMsg").className='msg '+(r.ok?'ok':'err');if(r.ok){$("invDelta").value='';$("invNote").value='';loadInventory()}};
$("refreshReviews").onclick=loadReviews;$("reviewSearch").oninput=()=>{reviewsPage=1;loadReviews()};$("reviewsPrev").onclick=()=>{reviewsPage=Math.max(1,reviewsPage-1);loadReviews()};$("reviewsNext").onclick=()=>{reviewsPage++;loadReviews()};
$("refreshCarts").onclick=loadCarts;$("refreshModeration").onclick=loadModeration;$("refreshReports").onclick=loadReports;$("refreshActivity").onclick=loadActivity;$("reloadSettings").onclick=loadSettings;
$("savePolicies").onclick=async()=>{const body={policy_shipping:$('policyShipping').value,policy_exchange:$('policyExchange').value,policy_privacy:$('policyPrivacy').value,policy_terms:$('policyTerms').value};const r=await api('/api/admin/settings',{method:'POST',body:JSON.stringify(body)});$('policyMsg').textContent=r.ok?'تم حفظ السياسات.':'تعذر حفظ السياسات.';$('policyMsg').className='msg '+(r.ok?'ok':'err')};
$("saveSettings").onclick=async()=>{const body={whatsapp_number:$('setWhatsapp').value.trim(),store_phone:$('setPhone').value.trim(),store_email:$('setEmail').value.trim(),free_shipping_over:$('setFreeOver').value,delivery_min_days:$('setDeliveryMin').value,delivery_max_days:$('setDeliveryMax').value,shipping_rates:JSON.stringify(Object.fromEntries([...document.querySelectorAll('[data-shipping-rate]')].map(el=>[el.dataset.shippingRate,Number(el.value)])))};const r=await api('/api/admin/settings',{method:'POST',body:JSON.stringify(body)});$('settingsMsg').textContent=r.ok&&r.data?.ok?'تم حفظ إعدادات المتجر.':'تعذر الحفظ: '+(r.data?.error||'راجع البيانات');$('settingsMsg').className='msg '+(r.ok?'ok':'err')};
$("addPattern").onclick=async()=>{const pattern=$("banPattern").value.trim(),note=$("banNote").value.trim();if(!pattern){$("patternMsg").textContent='اكتب الكلمة أو النمط أولاً.';return}const r=await api('/api/admin/banned-patterns',{method:'POST',body:JSON.stringify({pattern,note})});$("patternMsg").textContent=r.ok?'تمت إضافة النمط.':'تعذر إضافة النمط.';$("patternMsg").className='msg '+(r.ok?'ok':'err');if(r.ok){$("banPattern").value='';$("banNote").value='';loadModeration()}};
function exportOrders(){exportCSV('maison-noir-orders.csv',ordersCache.map(o=>({order_id:o.id,customer:o.customer_name,phone:o.phone,total:o.total,status:STATUS_LABEL[o.status]||o.status,created_at:dt(o.created_at)})))}
$("exportOrders").onclick=async()=>{try{const st=$("orderStatusFilter").value,q=$("orderSearch").value.trim(),qs=new URLSearchParams();if(st)qs.set('status',st);if(q)qs.set('q',q);const rows=await fetchAllPages('/api/admin/orders'+(qs.toString()?'?'+qs.toString():''));exportCSV('maison-noir-orders.csv',rows.map(o=>({id:o.id,customer:o.customer_name,phone:o.phone,total:o.total,status:STATUS_LABEL[o.status]||o.status,created_at:dt(o.created_at)})))}catch(e){toast(e.message,true)}};$("exportUsers").onclick=async()=>{try{const rows=await fetchAllPages('/api/admin/users');exportCSV('maison-noir-customers.csv',rows.map(u=>({name:u.customer_name,phone:u.phone,orders:u.orders_count,delivered_spend:u.total_spent,is_admin:u.is_admin,created_at:dt(u.created_at)})))}catch(e){toast(e.message,true)}};
$("exportReviews").onclick=async()=>{try{const rows=await fetchAllPages('/api/admin/reviews');exportCSV('maison-noir-reviews.csv',rows.map(x=>({product:x.name_ar,customer:x.customer_name,phone:x.phone,rating:x.rating,comment:x.comment,created_at:dt(x.created_at)})))}catch(e){toast(e.message,true)}};
$("reportOrders").onclick=async()=>{try{const rows=await fetchAllPages('/api/admin/orders');exportCSV('maison-noir-orders.csv',rows.map(o=>({id:o.id,customer:o.customer_name,phone:o.phone,total:o.total,status:o.status,created_at:dt(o.created_at)})))}catch(e){toast(e.message,true)}};
$("reportProducts").onclick=async()=>{const r=await api('/api/admin/products');if(r.ok)exportCSV('maison-noir-inventory.csv',(r.data.products||[]).map(x=>({id:x.id,name:x.name_ar,color:x.color_name,price:x.price,stock:x.stock,active:x.active})))};
$("reportUsers").onclick=async()=>{try{const rows=await fetchAllPages('/api/admin/users');exportCSV('maison-noir-customers.csv',rows.map(x=>({name:x.customer_name,phone:x.phone,orders:x.orders_count,total_spent:x.total_spent})))}catch(e){toast(e.message,true)}};
$("reportReviews").onclick=async()=>{try{const rows=await fetchAllPages('/api/admin/reviews');exportCSV('maison-noir-reviews.csv',rows.map(x=>({product:x.name_ar,customer:x.customer_name,rating:x.rating,comment:x.comment})))}catch(e){toast(e.message,true)}};
$("orderStatusFilter").onchange = ()=>{ordersPage=1;loadOrders()};
$("toStore").onclick = () => location.href = "/";
$("logout").onclick = async () => {
  try{ await fetch("/api/logout", {method:"POST"}); }catch(e){}
  location.href = "/login.html";
};

// ---------- تحقق الدخول ----------
(async function init(){
  const {ok, data} = await api("/api/me");
  if(!ok || !data || !data.ok){ location.href = "/login.html"; return; }
  if(!data.is_admin){
    $("guard").hidden = false;
    $("guard").textContent = "الحساب ده مش أدمن.";
    location.href = "/";
    return;
  }
  ME = data;
  $("app").hidden = false;
  loadOverview();
})();

// low stock in overview if present

// بديل onerror المضمّن (CSP لا يسمح بالـ inline handlers): الاستماع لخطأ تحميل الصور في مرحلة الالتقاط
document.addEventListener("error", e => {
  const t = e.target;
  if (!t || t.tagName !== "IMG") return;
  if (t.classList.contains("thumb")) imgFallback(t);
  else if (t.closest && t.closest(".img-item")) t.style.opacity = ".25";
}, true);
