/* Product details: GET /api/products/:id + POST /api/reviews + POST /api/wishlist */
(async () => {
  const root = document.getElementById('pdp');
  const id = new URLSearchParams(location.search).get('id');
  if (!id) { root.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>منتج غير محدد</h3><a href="/collections.html" class="btn btn-outline" style="margin-top:16px">العودة للمجموعات</a></div>'; return; }
  let group;
  try { group = await MN.product(id); }
  catch (e) { root.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>المنتج غير موجود</h3><a href="/collections.html" class="btn btn-outline" style="margin-top:16px">تصفح المجموعات</a></div>'; return; }

  const colors = Array.isArray(group.colors) && group.colors.length
    ? group.colors
    : [{ id: group.id, name: group.color || '', hex: '', p: group.p || 0, d: group.d || 0, stock: group.stock || 0, sizes: group.sizes || {}, img: group.img, images: group.images || [] }];
  let selected = colors.find(c => String(c.id) === String(id)) || colors.find(c => Number(c.stock) > 0) || colors[0];
  let selectedSize = '', qty = 1, ratingValue = 5, activeImageIndex = 0;
  const reviews = group.reviews_list || [];
  const money = n => MN.money(Math.round(Number(n) || 0));
  const sizeEntries = c => Object.entries(c.sizes || {}).filter(([k]) => String(k).trim());
  const available = c => Number(c.stock || 0) > 0;
  const gallery = c => (Array.isArray(c.images) && c.images.length ? c.images : [c.img]).filter(u => typeof u === 'string' && (/^https?:\/\//i.test(u.trim()) || u.trim().startsWith('/') || u.trim().startsWith('data:image/')));
  const stars = n => '★'.repeat(Math.max(0, Math.min(5, Math.round(Number(n) || 0)))) + '☆'.repeat(5 - Math.max(0, Math.min(5, Math.round(Number(n) || 0))));
  const priceOf = c => Math.round(Number(c.p || 0) * (100 - Number(c.d || 0)) / 100);
  const maxQtyForSize = () => {
    const sizes = sizeEntries(selected);
    if (sizes.length) { const s = sizes.find(([k]) => k === selectedSize); return s ? Number(s[1]) : 0; }
    return Number(selected.stock || 0);
  };
  function render() {
    const imgs = gallery(selected);
    const sizes = sizeEntries(selected);
    if (!sizes.some(([s, q]) => s === selectedSize && Number(q) > 0)) selectedSize = (sizes.find(([, q]) => Number(q) > 0) || [])[0] || '';
    const maxQ = Math.max(1, Math.min(20, maxQtyForSize() || 1));
    if (qty > maxQ) qty = maxQ;
    const price = priceOf(selected);
    const rating = Number(group.rating || 0), count = Number(group.reviews || reviews.length || 0);
    const inStock = maxQtyForSize() >= 1;
    const sizeHint = sizes.length
      ? '<small class="stock-hint ' + (inStock ? 'in' : '') + '">' + (inStock ? 'مقاسات متاحة — اختر المقاس المناسب' : 'نفدت هذه القطعة حاليًا') + '</small>'
      : '<small class="stock-hint ' + (inStock ? 'in' : '') + '">' + (inStock ? 'متاح للطلب فورًا' : 'نفدت هذه القطعة حاليًا') + '</small>';
    const colorsHtml = colors.length > 1
      ? '<div class="option-group"><span class="option-label">اللون: <b>' + MN.esc(selected.name || '') + '</b></span><div class="color-list">'
        + colors.map(c => '<button type="button" class="color-swatch ' + (String(c.id) === String(selected.id) ? 'active' : '') + '" data-color-id="' + MN.esc(c.id) + '" title="' + MN.esc(c.name || 'لون') + '" aria-label="' + MN.esc(c.name || 'اختيار اللون') + '" ' + (!available(c) ? 'data-soldout="true"' : '') + '><span style="background:' + (/^#[0-9a-fA-F]{3,8}$/.test(c.hex || '') ? MN.esc(c.hex) : '#777') + '"></span></button>').join('')
        + '</div><p class="color-name-note">' + MN.esc(selected.name || '') + '</p></div>' : '';
    const sizesHtml = sizes.length
      ? '<div class="option-group"><div class="option-label-row"><span class="option-label">المقاس</span><button type="button" class="text-link" id="sizeGuide">دليل المقاسات</button></div><div class="size-list">'
        + sizes.map(([sz, q2]) => '<button type="button" class="size-btn ' + (sz === selectedSize ? 'active' : '') + '" data-size="' + MN.esc(sz) + '" ' + (Number(q2) <= 0 ? 'disabled' : '') + ' aria-label="المقاس ' + MN.esc(sz) + '">' + MN.esc(sz) + '</button>').join('')
        + '</div>' + sizeHint + '</div>' : '';
    root.innerHTML =
      '<div class="pdp-gallery"><div class="pdp-main-img" data-product-viewer>'
      + (imgs[0] ? '<img src="' + MN.esc(imgs[activeImageIndex] || imgs[0]) + '" alt="' + MN.esc(group.ar || '') + ' — ' + ['الأمام', 'الخلف', 'التفاصيل'][activeImageIndex] + '" id="mainImg" draggable="false">' : '<div class="image-fallback">✧</div>')
      + (imgs.length > 1 ? '<button type="button" class="viewer-arrow viewer-prev" data-gallery-prev aria-label="الصورة السابقة">‹</button><button type="button" class="viewer-arrow viewer-next" data-gallery-next aria-label="الصورة التالية">›</button><div class="viewer-caption" aria-live="polite"><span data-viewer-angle>' + ['الأمام', 'الخلف', 'التفاصيل'][activeImageIndex] + '</span><span data-viewer-count>' + String(activeImageIndex + 1).padStart(2, '0') + ' / ' + String(imgs.length).padStart(2, '0') + '</span></div>' : '')
      + '</div>'
      + (imgs.length > 1 ? '<p class="gallery-hint">اسحب الصورة أو اختر زاوية لمشاهدة القطعة من كل ناحية</p><div class="pdp-thumbs">' + imgs.map((im, i) => '<button type="button" class="' + (i === activeImageIndex ? 'active' : '') + '" data-img-index="' + i + '" aria-label="' + (['الأمام', 'الخلف', 'التفاصيل'][i] || ('زاوية ' + (i + 1))) + ' — صورة ' + (i + 1) + '" aria-pressed="' + (i === activeImageIndex) + '"><img src="' + MN.esc(im) + '" alt="" loading="lazy"></button>').join('') + '</div>' : '')
      + '</div>'
      + '<div class="pdp-info">'
      + '<span class="eyebrow">' + MN.esc(MN.catLabel(group.c) || group.c || 'MAISON NOIR') + '</span>'
      + '<h1>' + MN.esc(group.ar || group.en || 'منتج') + '</h1>'
      + '<div class="product-rating"><span class="stars" aria-hidden="true">' + stars(rating) + '</span><b>' + (rating ? rating.toFixed(1) : 'جديد') + '</b><a href="#reviews">(' + count + ' تقييم)</a></div>'
      + '<div class="pdp-price">' + money(price)
      + (Number(selected.d) > 0 ? '<span class="old">' + money(selected.p) + '</span><span class="save">وفّر ' + Number(selected.d) + '%</span>' : '')
      + '</div>'
      + colorsHtml + sizesHtml
      + '<div class="qty-row"><span class="option-label">الكمية</span>'
      + '<span class="qty-stepper"><button type="button" id="qtyMinus" aria-label="إنقاص الكمية">−</button><output id="qtyOut" aria-live="polite">' + qty + '</output><button type="button" id="qtyPlus" aria-label="زيادة الكمية">+</button></span>'
      + '<small class="stock-hint" style="margin:0">الحد الأقصى ' + maxQ + ' قطعة</small></div>'
      + '<div class="pdp-actions">'
      + '<button class="btn btn-outline" id="addCart" ' + (!inStock ? 'disabled' : '') + '>أضف إلى السلة</button>'
      + '<button class="btn btn-gold" id="buyNow" ' + (!inStock ? 'disabled' : '') + '>اشترِ الآن</button>'
      + '<button class="btn btn-outline fav-btn" id="addWishlist" type="button" aria-label="أضف للمفضلة">♡</button>'
      + '</div>'
      + '<div class="pdp-desc">' + MN.esc(group.desc_ar || 'قطعة منتقاة بعناية من MAISON NOIR، بتفاصيل مدروسة وخامات مختارة.') + '</div>'
      + '<div class="product-assurance"><span>جودة مختارة بعناية</span><span>توصيل لكل محافظات مصر</span><span>الدفع عند الاستلام</span></div>'
      + '</div>';
    binds();
    syncSticky(inStock);
  }
  function addToCart() {
    if (!available(selected)) { MN.toast('هذا اللون غير متاح حاليًا', true); return false; }
    if (maxQtyForSize() < 1) { MN.toast('هذا المقاس نفد حاليًا', true); return false; }
    const sizes = sizeEntries(selected);
    if (sizes.length && !selectedSize) { MN.toast('اختر المقاس أولًا', true); return false; }
    const existingQty = (MN.cart.get().find(x => String(x.id) === String(selected.id) && (x.size || '') === (selectedSize || '') && (x.color || '') === (selected.name || ''))?.qty || 0);
    const maxAddable = Math.min(20, maxQtyForSize());
    if (existingQty + qty > maxAddable) {
      MN.toast('المتاح من هذا المقاس ' + maxAddable + ' قطعة — لديك ' + existingQty + ' في السلة', true);
      return false;
    }
    MN.cart.add({
      id: selected.id, name: group.ar || group.en || 'منتج', price: priceOf(selected),
      img: gallery(selected)[0] || '', size: selectedSize, color: selected.name || '', qty
    });
    updateCartBadge(); MN.toast('تمت الإضافة إلى السلة'); return true;
  }
  function binds() {
    const mainImage = root.querySelector('#mainImg');
    if (mainImage) mainImage.onerror = () => { mainImage.outerHTML = '<div class="image-fallback">الصورة غير متاحة</div>'; };
    const setImage = index => {
      const imgs = gallery(selected); if (!imgs.length) return;
      activeImageIndex = (index + imgs.length) % imgs.length;
      const main = root.querySelector('#mainImg');
      if (main) { main.src = imgs[activeImageIndex]; main.alt = (group.ar || '') + ' — ' + (['الأمام', 'الخلف', 'التفاصيل'][activeImageIndex] || ('زاوية ' + (activeImageIndex + 1))); }
      const angle = root.querySelector('[data-viewer-angle]'), count = root.querySelector('[data-viewer-count]');
      if (angle) angle.textContent = ['الأمام', 'الخلف', 'التفاصيل'][activeImageIndex] || ('زاوية ' + (activeImageIndex + 1));
      if (count) count.textContent = String(activeImageIndex + 1).padStart(2, '0') + ' / ' + String(imgs.length).padStart(2, '0');
      root.querySelectorAll('[data-img-index]').forEach(x => {
        const active = Number(x.dataset.imgIndex) === activeImageIndex;
        x.classList.toggle('active', active); x.setAttribute('aria-pressed', String(active));
      });
    };
    root.querySelectorAll('[data-img-index]').forEach(btn => btn.onclick = () => setImage(Number(btn.dataset.imgIndex)));
    const prev = root.querySelector('[data-gallery-prev]'), next = root.querySelector('[data-gallery-next]');
    if (prev) prev.onclick = () => setImage(activeImageIndex - 1);
    if (next) next.onclick = () => setImage(activeImageIndex + 1);
    const viewer = root.querySelector('[data-product-viewer]');
    if (viewer && gallery(selected).length > 1) {
      let touchStart = null;
      let pointerStart = null;
      viewer.addEventListener('touchstart', e => { touchStart = e.changedTouches[0].clientX; }, { passive: true });
      viewer.addEventListener('touchend', e => {
        if (touchStart === null) return;
        const delta = e.changedTouches[0].clientX - touchStart;
        if (Math.abs(delta) > 35) setImage(activeImageIndex + (delta < 0 ? 1 : -1));
        touchStart = null;
      }, { passive: true });
      viewer.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) pointerStart = e.clientX; });
      viewer.addEventListener('pointerup', e => {
        if (pointerStart === null) return;
        const delta = e.clientX - pointerStart;
        if (Math.abs(delta) > 35) setImage(activeImageIndex + (delta < 0 ? 1 : -1));
        pointerStart = null;
      });
      viewer.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); setImage(activeImageIndex + 1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); setImage(activeImageIndex - 1); }
      });
      viewer.tabIndex = 0; viewer.setAttribute('aria-label', 'معرض صور المنتج. استخدم السهمين أو اسحب لتغيير زاوية العرض.');
    }
    root.querySelectorAll('[data-color-id]').forEach(btn => btn.onclick = () => {
      selected = colors.find(c => String(c.id) === btn.dataset.colorId) || selected;
      selectedSize = ''; qty = 1; activeImageIndex = 0; render();
    });
    root.querySelectorAll('[data-size]').forEach(btn => btn.onclick = () => {
      selectedSize = btn.dataset.size; qty = 1;
      root.querySelectorAll('[data-size]').forEach(x => x.classList.toggle('active', x === btn));
      render();
    });
    const minus = document.getElementById('qtyMinus'), plus = document.getElementById('qtyPlus');
    if (minus) minus.onclick = () => { if (qty > 1) { qty--; document.getElementById('qtyOut').textContent = qty; } };
    if (plus) plus.onclick = () => {
      const maxQ = Math.max(1, Math.min(20, maxQtyForSize() || 1));
      if (qty < maxQ) { qty++; document.getElementById('qtyOut').textContent = qty; }
      else MN.toast('الحد الأقصى المتاح ' + maxQ + ' قطعة', true);
    };
    document.getElementById('addCart').onclick = e => { if (addToCart()) MN.animateBag(e.currentTarget); };
    document.getElementById('buyNow').onclick = () => { if (addToCart()) location.href = '/checkout.html'; };
    const fav = document.getElementById('addWishlist');
    if (fav) fav.onclick = async () => {
      const me = await MN.me();
      if (!me || !me.ok) { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search); return; }
      try {
        const r = await MN.req('/api/wishlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: selected.id }) });
        MN.toast(r.data.ok ? 'أُضيف المنتج للمفضلة' : 'تعذر الإضافة للمفضلة', !r.data.ok);
        if (r.data.ok) fav.classList.add('active');
      } catch (e) { MN.toast('تعذر الإضافة للمفضلة', true); }
    };
    const guide = document.getElementById('sizeGuide');
    if (guide) guide.onclick = showSizeGuide;
  }
  function syncSticky(inStock) {
    const bar = document.getElementById('pdpStickyBar');
    if (!bar) return;
    const nameEl = bar.querySelector('[data-sticky-name]');
    const priceEl = bar.querySelector('[data-sticky-price]');
    const btn = bar.querySelector('[data-sticky-add]');
    if (nameEl) nameEl.textContent = group.ar || group.en || 'منتج';
    if (priceEl) priceEl.textContent = money(priceOf(selected));
    const canAdd = !!inStock && maxQtyForSize() >= 1;
    bar.classList.toggle('has-product', canAdd);
    document.body.classList.toggle('has-pdp-sticky', canAdd);
    bar.setAttribute('aria-hidden', String(!canAdd));
    btn.disabled = !canAdd;
    btn.tabIndex = canAdd ? 0 : -1;
    btn.onclick = () => { if (addToCart()) location.href = '/checkout.html'; };
  }
  function sizeLabel(s) {
    const m = { XS: 'صغير جدًا', S: 'صغير', M: 'متوسط', L: 'كبير', XL: 'كبير جدًا', XXL: 'كبير جدًا 2' };
    return m[String(s).toUpperCase()] || ('مقاس ' + s);
  }
  function showSizeGuide() {
    const chest = { XS: '76–82', S: '82–90', M: '90–98', L: '98–106', XL: '106–114', XXL: '114–122', XXXL: '122–130' };
    const sizes = sizeEntries(selected).map(([k]) => k);
    const rows = sizes.map(sz => '<tr><td>' + MN.esc(sz) + '</td><td>' + MN.esc(sizeLabel(sz)) + '</td><td>' + (chest[String(sz).toUpperCase()] || 'غير محدد') + '</td></tr>').join('');
    const returnFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'mn-modal-backdrop';
    overlay.innerHTML = '<section class="mn-modal" role="dialog" aria-modal="true" aria-labelledby="sizeGuideTitle">'
      + '<div class="quick-modal-head"><div><span class="eyebrow">دليل المقاسات</span><h2 id="sizeGuideTitle">اختر مقاسك</h2></div>'
      + '<button type="button" class="mn-modal-close" aria-label="إغلاق دليل المقاسات">×</button></div>'
      + '<p class="muted-note">اختر المقاس المعتاد لك. تختلف القياسات حسب تصميم القطعة.</p>'
      + '<div class="table-scroll"><table><thead><tr><th>المقاس</th><th>التسمية</th><th>محيط الصدر التقريبي (سم)</th></tr></thead><tbody>'
      + (rows || '<tr><td colspan="3">لا توجد مقاسات لهذه القطعة.</td></tr>')
      + '</tbody></table></div>'
      + '<small class="muted-note">الأرقام مرجع عام لمحيط الجسم وليست قياسات فعلية للقطعة، وقد تختلف حسب القَصّة والجنس والماركة. للقياس الخاص بالمنتج، تواصل معنا قبل الطلب.</small></section>';
    document.body.appendChild(overlay);
    const closeBtn = overlay.querySelector('.mn-modal-close');
    function onKeydown(e) {
      if (e.key === 'Escape') closeGuide();
      if (e.key === 'Tab') {
        const f = [...overlay.querySelectorAll('button:not([disabled])')].filter(el => el.offsetParent !== null || el === document.activeElement);
        if (f.length && e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (f.length && !e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    }
    function closeGuide() {
      overlay.remove();
      document.removeEventListener('keydown', onKeydown, true);
      if (returnFocus && returnFocus.focus) returnFocus.focus();
    }
    closeBtn.onclick = closeGuide;
    overlay.onclick = e => { if (e.target === overlay) closeGuide(); };
    document.addEventListener('keydown', onKeydown, true);
    closeBtn.focus();
  }
  function renderReviews() {
    const host = document.getElementById('reviews');
    if (!host) return;
    const starsBtns = [1, 2, 3, 4, 5].map(n =>
      '<button type="button" data-rate="' + n + '" class="' + (n === ratingValue ? 'on' : '') + '" aria-label="تقييم ' + n + ' من 5">★</button>').join('');
    host.innerHTML = '<div class="reviews-head"><div><span class="eyebrow">CLIENT NOTES</span><h2>آراء العملاء</h2></div>'
      + '<div class="reviews-average"><span class="stars">' + stars(group.rating) + '</span><strong>' + Number(group.rating || 0).toFixed(1) + '</strong><small class="muted-note">' + Number(group.reviews || reviews.length || 0) + ' تقييم</small></div></div>'
      + '<div class="review-list">'
      + (reviews.length ? reviews.map(r =>
        '<article class="review-card"><div class="r-meta"><span><span class="stars">' + stars(r.rating) + '</span> · <span class="verified">' + (r.verified ? 'شراء موثّق' : 'عميل') + '</span></span>'
        + '<time>' + (r.created_at ? new Date(Number(r.created_at)).toLocaleDateString('ar-EG') : '') + '</time></div>'
        + '<p>' + MN.esc(r.comment || 'تقييم بدون تعليق') + '</p></article>').join('')
        : '<p class="muted-note">لا توجد تقييمات بعد. كن أول من يشارك رأيه بعد استلام المنتج.</p>')
      + '</div>'
      + '<div class="review-form-wrap"><h3>شاركنا رأيك</h3><p class="muted-note">التقييم متاح للعملاء الذين استلموا هذا المنتج فعليًا.</p>'
      + '<form id="reviewForm"><div class="form-group"><label>تقييمك</label><div class="rating-input" role="radiogroup" aria-label="اختر التقييم">' + starsBtns + '</div></div>'
      + '<div class="form-group"><label for="reviewComment">تعليقك (اختياري)</label><textarea id="reviewComment" maxlength="500" rows="3" placeholder="ما الذي أعجبك في القطعة؟"></textarea></div>'
      + '<button class="btn btn-gold" type="submit" id="reviewSubmit">إرسال التقييم</button>'
      + '<p id="reviewMsg" aria-live="polite" style="margin-top:10px"></p></form></div>';
    host.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => {
      ratingValue = Number(b.dataset.rate);
      host.querySelectorAll('[data-rate]').forEach(x => x.classList.toggle('on', Number(x.dataset.rate) === ratingValue));
    });
    const form = document.getElementById('reviewForm');
    form.onsubmit = async e => {
      e.preventDefault();
      const msg = document.getElementById('reviewMsg');
      const btn = document.getElementById('reviewSubmit');
      btn.disabled = true;
      try {
        const r = await MN.req('/api/reviews', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ product_id: selected.id, rating: ratingValue, comment: document.getElementById('reviewComment').value })
        });
        const d = r.data;
        if (!d.ok) {
          const errors = { UNAUTHORIZED: 'سجّل الدخول أولًا.', MUST_PURCHASE: 'يمكنك التقييم بعد استلام المنتج.', COMMENT_BANNED: 'تم إيقاف التعليق مؤقتًا.', COMMENT_REJECTED: 'لم يتم قبول التعليق لمخالفته قواعد المحتوى.', BAD_INPUT: 'اختر تقييمًا صحيحًا.' };
          msg.textContent = d.message || errors[d.error] || 'تعذر إرسال التقييم.';
          msg.className = 'error-text'; return;
        }
        MN.toast('شكرًا لمشاركة رأيك'); location.reload();
      } catch (err) { msg.textContent = 'تعذر الاتصال. حاول مرة أخرى.'; msg.className = 'error-text'; }
      finally { btn.disabled = false; }
    };
  }
  render();
  const reviewSection = document.createElement('section');
  reviewSection.id = 'reviews';
  reviewSection.className = 'section container product-reviews';
  document.querySelector('main.container').after(reviewSection);
  renderReviews();
  document.title = (group.ar || group.en || 'منتج') + ' | MAISON NOIR';
  if (typeof MN.rememberProduct === 'function') {
    MN.rememberProduct({ id: group.id, ar: group.ar, en: group.en, c: group.c, p: group.p, d: group.d, rating: group.rating, reviews: group.reviews, stock: group.stock, img: group.img, images: group.images || [] });
  }
  (async () => {
    try {
      const all = await MN.products();
      const sameCat = all.filter(p => String(p.id) !== String(group.id) && String(p.c) === String(group.c) && Number(p.stock || 0) > 0);
      const others = all.filter(p => String(p.id) !== String(group.id) && String(p.c) !== String(group.c) && Number(p.stock || 0) > 0);
      const picks = [...sameCat, ...others].slice(0, 4);
      const section = document.getElementById('completeLook');
      const grid = document.getElementById('completeGrid');
      if (section && grid && picks.length) {
        grid.innerHTML = picks.map(p => MN.productCard(p)).join('');
        section.hidden = false;
        if (typeof MN.initLuxuryReveal === 'function') MN.initLuxuryReveal(section);
      }
    } catch (e) {}
  })();

})();
