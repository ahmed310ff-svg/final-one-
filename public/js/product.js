(async () => {
  const root = document.getElementById("pdp");
  const id = new URLSearchParams(location.search).get("id");
  if (!id) { root.innerHTML='<div class="empty-state"><h3>منتج غير محدد</h3><a href="/collections.html" class="btn btn-outline">العودة للمجموعات</a></div>'; return; }
  let group;
  try { group = await MN.product(id); } catch { root.innerHTML='<div class="empty-state"><h3>المنتج غير موجود</h3><a href="/collections.html" class="btn btn-outline">تصفح المجموعة</a></div>'; return; }
  const colors = Array.isArray(group.colors) && group.colors.length ? group.colors : [{id:group.id,name:group.color||'',hex:'',p:group.p||0,d:group.d||0,stock:group.stock||0,sizes:group.sizes||{},img:group.img,images:group.images||[]}];
  let selected = colors.find(c => String(c.id) === String(id)) || colors.find(c => c.stock > 0) || colors[0];
  let selectedSize = '';
  const reviews = group.reviews_list || [];
  const money = n => MN.money(Math.round(Number(n||0)));
  const sizeEntries = c => Object.entries(c.sizes || {}).filter(([k]) => String(k).trim());
  const sizeNames = c => sizeEntries(c).map(([k])=>k);
  const available = c => Number(c.stock||0) > 0;
  const gallery = c => (Array.isArray(c.images)&&c.images.length?c.images:[c.img]).filter(Boolean);
  const stars = n => '★'.repeat(Math.max(0,Math.min(5,Math.round(Number(n)||0)))) + '☆'.repeat(5-Math.max(0,Math.min(5,Math.round(Number(n)||0))));
  function render() {
    const imgs = gallery(selected);
    const sizes = sizeEntries(selected);
    if (!sizes.some(([s,q])=>s===selectedSize && Number(q)>0)) selectedSize = (sizes.find(([,q])=>Number(q)>0)||[])[0] || '';
    const price = Math.round(Number(selected.p||0)*(100-Number(selected.d||0))/100);
    const rating = Number(group.rating||0), count = Number(group.reviews||reviews.length||0);
    root.innerHTML = `
      <div class="pdp-gallery">
        <div class="pdp-main-img">${imgs[0]?`<img src="${MN.esc(imgs[0])}" alt="${MN.esc(group.ar||'') }" id="mainImg">`:`<div class="image-fallback">✧</div>`}</div>
        ${imgs.length>1?`<div class="pdp-thumbs">${imgs.map((im,i)=>`<button type="button" class="${i===0?'active':''}" data-img-index="${i}"><img src="${MN.esc(im)}" alt="صورة ${i+1}" loading="lazy"></button>`).join('')}</div>`:''}
      </div>
      <div class="pdp-info">
        <span class="eyebrow">${MN.esc(group.c||'MAISON NOIR')}</span>
        <h1>${MN.esc(group.ar||group.en||'منتج')}</h1>
        <div class="product-rating"><span>${stars(rating)}</span><b>${rating?rating.toFixed(1):'جديد'}</b><a href="#reviews">(${count} تقييم)</a></div>
        <div class="pdp-price">${money(price)} ${Number(selected.d)>0?`<span class="old">${money(selected.p)}</span>`:''}</div>
        ${colors.length>1?`<div class="option-group"><span class="option-label">اللون: <b>${MN.esc(selected.name||'') }</b></span><div class="color-list">${colors.map(c=>`<button type="button" class="color-swatch ${c.id===selected.id?'active':''}" data-color-id="${c.id}" title="${MN.esc(c.name||'لون') }" aria-label="${MN.esc(c.name||'اختيار اللون') }" ${!available(c)?'data-soldout="true"':''}><span style="background:${/^#[0-9a-fA-F]{3,8}$/.test(c.hex||'')?c.hex:'#777'}"></span></button>`).join('')}</div></div>`:''}
        ${sizes.length?`<div class="option-group"><div class="option-label-row"><span class="option-label">المقاس</span><button type="button" class="text-link" id="sizeGuide">دليل المقاسات</button></div><div class="size-list">${sizes.map(([sz,qty])=>`<button type="button" class="size-btn ${sz===selectedSize?'active':''} ${Number(qty)<=0?'disabled':''}" data-size="${MN.esc(sz)}" ${Number(qty)<=0?'disabled':''}>${MN.esc(sz)}</button>`).join('')}</div><small class="stock-hint">${available(selected)?'اختَر المقاس المناسب لك':'نفدت هذه القطعة حالياً'}</small></div>`:''}
        <div class="pdp-actions"><button class="btn btn-outline btn-full" id="addWishlist" type="button">♡ أضف للمفضلة</button><button class="btn btn-primary btn-full" id="addCart" ${!available(selected)?'disabled':''}>أضف إلى السلة</button><button class="btn btn-outline btn-full" id="buyNow" ${!available(selected)?'disabled':''}>اشترِ الآن</button></div>
        <div class="pdp-desc">${MN.esc(group.desc_ar||'قطعة منتقاة بعناية من MAISON NOIR، بتفاصيل مدروسة وخامات مختارة.')}</div>
        <div class="product-assurance"><span>✓ جودة مختارة بعناية</span><span>✓ توصيل لكل محافظات مصر</span><span>✓ الدفع عند الاستلام</span></div>
      </div>`;
    const mainImage=root.querySelector('#mainImg'); if(mainImage) mainImage.onerror=()=>{mainImage.replaceWith(Object.assign(document.createElement('div'),{className:'image-fallback',textContent:'الصورة غير متاحة'}));};
    root.querySelectorAll('[data-img-index]').forEach(btn=>btn.onclick=()=>{const img=imgs[Number(btn.dataset.imgIndex)];const main=root.querySelector('#mainImg');if(main)main.src=img;root.querySelectorAll('[data-img-index]').forEach(x=>x.classList.toggle('active',x===btn));});
    root.querySelectorAll('[data-color-id]').forEach(btn=>btn.onclick=()=>{selected=colors.find(c=>String(c.id)===btn.dataset.colorId)||selected;selectedSize='';render();});
    root.querySelectorAll('[data-size]').forEach(btn=>btn.onclick=()=>{selectedSize=btn.dataset.size;root.querySelectorAll('[data-size]').forEach(x=>x.classList.toggle('active',x===btn));});
    const add = () => {
      if (!available(selected)) { MN.toast('هذا اللون غير متاح حالياً',true); return false; }
      if (sizes.length && !selectedSize) { MN.toast('اختر المقاس أولاً',true); return false; }
      MN.cart.add({id:selected.id,name:group.ar||group.en||'منتج',price,img:imgs[0]||'',size:selectedSize,color:selected.name||'',qty:1});
      updateCartBadge(); MN.toast('تمت الإضافة إلى السلة'); return true;
    };
    document.getElementById('addCart').onclick=()=>{if(add())openCart();};
    const fav=document.getElementById('addWishlist');if(fav)fav.onclick=async()=>{const me=await MN.me();if(!me?.ok){location.href='/login.html?next='+encodeURIComponent(location.pathname+location.search);return;}const r=await fetch('/api/wishlist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product_id:selected.id})});const d=await r.json().catch(()=>({}));MN.toast(d.ok?'أضيف المنتج للمفضلة':'تعذر الإضافة للمفضلة',!d.ok);};
    document.getElementById('buyNow').onclick=()=>{if(add())location.href='/checkout.html';};
    const guide=document.getElementById('sizeGuide'); if(guide) guide.onclick=showSizeGuide;
  }
  function showSizeGuide() {
    const sizes = sizeNames(selected);
    const chest = {XS:'76–82',S:'82–90',M:'90–98',L:'98–106',XL:'106–114',XXL:'114–122',XXXL:'122–130'};
    const rows = sizes.map(sz => `<tr><td>${MN.esc(sz)}</td><td>${sizeLabel(sz)}</td><td>${chest[String(sz).toUpperCase()] || 'غير محدد'}</td></tr>`).join('');
    const returnFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'mn-modal-backdrop';
    overlay.innerHTML = `<section class="mn-modal" role="dialog" aria-modal="true" aria-labelledby="sizeGuideTitle"><button type="button" class="mn-modal-close" aria-label="إغلاق دليل المقاسات">×</button><h2 id="sizeGuideTitle">دليل المقاسات</h2><p>اختَر المقاس المعتاد لك. تختلف القياسات حسب تصميم القطعة.</p><div class="table-scroll"><table><thead><tr><th>المقاس</th><th>التسمية</th><th>محيط الصدر التقريبي (سم)</th></tr></thead><tbody>${rows || '<tr><td colspan="3">لا توجد بيانات مقاسات لهذه القطعة.</td></tr>'}</tbody></table></div><small>الأرقام مرجع عام لمحيط الجسم وليست قياسات فعلية للقطعة، وقد تختلف حسب القَصّة والجنس والماركة. للحصول على قياس خاص بالمنتج، يُرجى التواصل معنا قبل الطلب.</small></section>`;
    document.body.appendChild(overlay);
    const closeBtn = overlay.querySelector('.mn-modal-close');

    function onKeydown(e) {
      if (e.key === 'Escape') { closeGuide(); return; }
      if (e.key === 'Tab') {
        const focusables = [...overlay.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
          .filter(el => el.offsetParent !== null || el === document.activeElement);
        if (!focusables.length) return;
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function closeGuide() {
      overlay.remove();
      document.removeEventListener('keydown', onKeydown, true);
      if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
    }
    closeBtn.onclick = closeGuide;
    overlay.onclick = e => { if (e.target === overlay) closeGuide(); };
    document.addEventListener('keydown', onKeydown, true);
    closeBtn.focus();
  }
  function sizeLabel(s, second=false){const m={XS:'صغير جداً',S:'صغير',M:'متوسط',L:'كبير',XL:'كبير جداً',XXL:'كبير جداً 2'};return m[String(s).toUpperCase()]||(second?'حسب تصميم القطعة':'مقاس '+s);}
  function renderReviews(){
    const host=document.getElementById('reviews'); if(!host)return;
    host.innerHTML=`<div class="reviews-head"><div><span class="eyebrow">CLIENT NOTES</span><h2>آراء العملاء</h2></div><div class="reviews-average"><strong>${Number(group.rating||0).toFixed(1)}</strong><span>${stars(group.rating)}</span><small>${Number(group.reviews||reviews.length)} تقييم</small></div></div>
      <div class="review-list">${reviews.length?reviews.map(r=>`<article class="review-card"><div><span class="review-stars">${stars(r.rating)}</span><small>${r.verified?'شراء موثّق':'عميل'}</small></div><p>${MN.esc(r.comment||'تقييم بدون تعليق')}</p><time>${r.created_at?new Date(Number(r.created_at)).toLocaleDateString('ar-EG'):' '}</time></article>`).join(''):'<p class="muted-note">لا توجد تقييمات بعد. كن أول من يشارك رأيه بعد استلام المنتج.</p>'}</div>
      <div class="review-form-wrap"><h3>شاركنا رأيك</h3><p class="muted-note">التقييم متاح للعملاء الذين استلموا هذا المنتج.</p><form id="reviewForm"><label for="reviewRating">تقييمك</label><select id="reviewRating" required><option value="5">5 — ممتاز</option><option value="4">4 — جيد جداً</option><option value="3">3 — جيد</option><option value="2">2 — مقبول</option><option value="1">1 — ضعيف</option></select><label for="reviewComment">تعليقك (اختياري)</label><textarea id="reviewComment" maxlength="500" rows="3" placeholder="ما الذي أعجبك في القطعة؟"></textarea><button class="btn btn-primary" type="submit">إرسال التقييم</button><p id="reviewMsg" aria-live="polite"></p></form></div>`;
    const form=document.getElementById('reviewForm'); form.onsubmit=async e=>{e.preventDefault();const msg=document.getElementById('reviewMsg');const btn=form.querySelector('button');btn.disabled=true;try{const r=await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product_id:selected.id,rating:Number(document.getElementById('reviewRating').value),comment:document.getElementById('reviewComment').value})});const d=await r.json();if(!d.ok){const errors={UNAUTHORIZED:'سجّل الدخول أولاً.',MUST_PURCHASE:'يمكنك التقييم بعد استلام المنتج.',COMMENT_BANNED:'تم إيقاف التعليق مؤقتاً.',COMMENT_REJECTED:'لم يتم قبول التعليق لمخالفته قواعد المحتوى.'};msg.textContent=d.message||errors[d.error]||'تعذر إرسال التقييم.';msg.className='error-text';return;}MN.toast('شكراً لمشاركة رأيك');location.reload();}catch{msg.textContent='تعذر الاتصال. حاول مرة أخرى.';msg.className='error-text';}finally{btn.disabled=false;}};
  }
  render();
  const reviewSection=document.createElement('section'); reviewSection.id='reviews'; reviewSection.className='section container-narrow product-reviews'; document.querySelector('main.container').after(reviewSection); renderReviews();
  document.title=(group.ar||group.en||'منتج')+' | MAISON NOIR';

  if (typeof MN.rememberProduct === "function") {
    MN.rememberProduct({ id: group.id, ar: group.ar, en: group.en, c: group.c, p: group.p, d: group.d, rating: group.rating, reviews: group.reviews, stock: group.stock, img: group.img, images: group.images || [] });
  }

  function syncStickyBar() {
    const bar = document.getElementById("pdpStickyBar");
    if (!bar) return;
    const priceNow = Math.round(Number(selected.p || 0) * (100 - Number(selected.d || 0)) / 100);
    const nameEl = bar.querySelector("[data-sticky-name]");
    const priceEl = bar.querySelector("[data-sticky-price]");
    const btn = bar.querySelector("[data-sticky-add]");
    if (nameEl) nameEl.textContent = group.ar || group.en || "منتج";
    if (priceEl) priceEl.textContent = money(priceNow);
    bar.classList.toggle("has-product", available(selected));
    bar.setAttribute("aria-hidden", String(!available(selected)));
    if (btn) btn.onclick = () => {
      if (!available(selected)) { MN.toast("هذا اللون غير متاح حالياً", true); return; }
      const sizesNow = sizeEntries(selected);
      if (sizesNow.length && !selectedSize) { MN.toast("اختر المقاس أولاً", true); return; }
      MN.cart.add({ id: selected.id, name: group.ar || group.en || "منتج", price: priceNow, img: gallery(selected)[0] || "", size: selectedSize, color: selected.name || "", qty: 1 });
      updateCartBadge();
      MN.toast("تمت الإضافة إلى السلة");
      openCart();
    };
  }
  syncStickyBar();
  root.addEventListener("click", () => setTimeout(syncStickyBar, 0));

  (async () => {
    try {
      const all = await MN.products();
      const sameCat = all.filter(p => String(p.id) !== String(group.id) && p.c === group.c && Number(p.stock || 0) > 0);
      const others = all.filter(p => String(p.id) !== String(group.id) && p.c !== group.c && Number(p.stock || 0) > 0);
      const picks = [...sameCat, ...others].slice(0, 4);
      const section = document.getElementById("completeLook");
      const grid = document.getElementById("completeGrid");
      if (section && grid && picks.length) {
        grid.innerHTML = picks.map(p => MN.productCard(p)).join("");
        section.hidden = false;
        if (typeof MN.initLuxuryReveal === "function") MN.initLuxuryReveal(section);
      }
    } catch (_) {}
  })();
})();
