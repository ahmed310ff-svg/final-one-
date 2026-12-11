(function(){
  const U = id => "https://images.unsplash.com/" + id + "?w=800&q=85&auto=format&fit=crop";

  let _cid = 0;
  const _cat = (o) => Object.assign({id: ++_cid}, o);
  window.CATALOG = [
    // ملابس
    {id:1, ar:"تيشيرت قطن أبيض", en:"White Cotton T-Shirt", c:"clothes", p:299, d:15, e:"👕", bg:"#f8f6f2",
     img:U("photo-1521572163474-6864f9cf17ab"), keys:["t-shirt","tshirt","تيشيرت","تي شيرت","قطن"]},
    {id:2, ar:"بنطلون جينز", en:"Blue Denim Jeans", c:"clothes", p:699, d:20, e:"👖", bg:"#d6e4f5",
     img:U("photo-1542272604-787c3835535d"), keys:["jeans","denim","جينز","بنطلون"]},
    {id:3, ar:"هودي رمادي", en:"Grey Hoodie", c:"clothes", p:649, d:10, e:"🧥", bg:"#e2e2e2",
     img:U("photo-1556821840-3a63f95609a7"), keys:["hoodie","sweatshirt","هودي","سويت شيرت","جاكيت"]},
    {id:4, ar:"جوانتي جلد", en:"Leather Gloves", c:"clothes", p:249, d:15, e:"🧤", bg:"#e8d5c0",
     img:U("photo-1584464491033-06628f3a6b7b"), keys:["glove","جوانتي","جوانتى","قفاز","جونتي"]},
    {id:5, ar:"كوتشي أبيض", en:"White Sneakers", c:"clothes", p:1199, d:20, e:"👟", bg:"#f0f0f0",
     img:U("photo-1549298916-b41d501d3772"), keys:["sneaker","shoe","كوتشي","كوتشى","حذاء","جزمة"]},
    {id:6, ar:"كاب", en:"Baseball Cap", c:"clothes", p:179, d:10, e:"🧢", bg:"#dce8f5",
     img:U("photo-1588850561407-ed78c282e89b"), keys:["cap","كاب","طاقية","قبعة"]},

    // إلكترونيات
    {id:7, ar:"سماعة إيربودز لاسلكية", en:"Wireless Earbuds", c:"electronics", p:899, d:25, e:"🎧", bg:"#eef1f5",
     img:U("photo-1590658268037-6bf12165a8df"), keys:["earbud","airpod","ايربودز","إيربودز","سماعة اذن","سماعة أذن"]},
    {id:8, ar:"باور بانك 10000 مللي", en:"Power Bank 10000mAh", c:"electronics", p:549, d:15, e:"🔋", bg:"#dbe7f5",
     img:U("photo-1609091839311-d5365f9ff1c5"), keys:["power bank","powerbank","باور بانك","شاحن متنقل"]},
    {id:9, ar:"ساعة ذكية", en:"Smart Watch", c:"electronics", p:1499, d:20, e:"⌚", bg:"#e8e8e8",
     img:U("photo-1546868871-7041f2a55e12"), keys:["smart watch","smartwatch","ساعة ذكية","سمارت واتش"]},
    {id:10, ar:"ماوس لاسلكي", en:"Wireless Mouse", c:"electronics", p:279, d:10, e:"🖱️", bg:"#f5e0e0",
     img:U("photo-1527864550417-7fd91fc51a46"), keys:["mouse","ماوس","فأرة"]},
    {id:11, ar:"سماعة رأس لاسلكية", en:"Wireless Headphones", c:"electronics", p:1299, d:20, e:"🎧", bg:"#e0e0e0",
     img:U("photo-1505740420928-5e560c06d30e"), keys:["headphone","headset","هيدفون","سماعة رأس","سماعة راس"]},
    {id:12, ar:"سبيكر بلوتوث", en:"Bluetooth Speaker", c:"electronics", p:799, d:15, e:"🔊", bg:"#d8dce5",
     img:U("photo-1608043152269-423dbba4e7e1"), keys:["speaker","سبيكر","سماعة بلوتوث","مكبر صوت"]},

    // المنزل
    {id:13, ar:"مج سيراميك", en:"Ceramic Mug", c:"home", p:119, d:10, e:"☕", bg:"#f0e6d8",
     img:U("photo-1514228742587-6b1558fcca3d"), keys:["mug","cup","مج","كوب","مق"]},
    {id:14, ar:"أباجورة", en:"Table Lamp", c:"home", p:499, d:15, e:"💡", bg:"#f5ecd8",
     img:U("photo-1507473885765-e6ed057f782c"), keys:["lamp","اباجورة","أباجورة","لمبة","أباجوره"]},
    {id:15, ar:"مخدة ديكور", en:"Throw Pillow", c:"home", p:199, d:10, e:"🛋️", bg:"#e8e8e8",
     img:U("photo-1584100936595-c0654b55a2e2"), keys:["pillow","cushion","مخدة","وسادة","كوشن"]},
    {id:16, ar:"نبتة في أصيص سيراميك", en:"Potted Plant", c:"home", p:229, d:10, e:"🪴", bg:"#dce8d5",
     img:U("photo-1485955900006-10f4d324d411"), keys:["plant","نبتة","زرعة","أصيص","اصيص"]},
    {id:17, ar:"طقم شمع معطر", en:"Scented Candles Set", c:"home", p:249, d:20, e:"🕯️", bg:"#f0e2cc",
     img:U("photo-1602874801007-bd458bb1b8b6"), keys:["candle","شمع","شمعة"]},
    {id:18, ar:"طقم فوط قطن", en:"Cotton Towel Set", c:"home", p:399, d:15, e:"🧺", bg:"#ece8e1",
     img:U("photo-1616627561950-9f746e330187"), keys:["towel","فوطة","فوط","منشفة","بشكير"]},

    // إكسسوارات
    {id:19, ar:"نظارة شمس", en:"Sunglasses", c:"acc", p:449, d:20, e:"🕶️", bg:"#e8e8e8",
     img:U("photo-1572635196237-14b3f281503f"), keys:["sunglass","نظارة شمس","نضارة شمس","نظارة"]},
    {id:20, ar:"محفظة جلد", en:"Leather Wallet", c:"acc", p:329, d:15, e:"👛", bg:"#e5d4bf",
     img:U("photo-1627123424574-724758594e93"), keys:["wallet","محفظة","محفظه"]},
    {id:21, ar:"ساعة يد كلاسيك", en:"Classic Wrist Watch", c:"acc", p:1199, d:25, e:"⌚", bg:"#e8dcc4",
     img:U("photo-1524592094714-0f0654e20314"), keys:["wrist watch","wristwatch","ساعة يد","ساعه يد","ساعة"]},
    {id:22, ar:"شنطة ظهر", en:"Backpack", c:"acc", p:649, d:15, e:"🎒", bg:"#d9d9d9",
     img:U("photo-1553062407-98eeb64c6a62"), keys:["backpack","bag","شنطة","شنطه","حقيبة"]},
    {id:23, ar:"حزام جلد", en:"Leather Belt", c:"acc", p:229, d:10, e:"👔", bg:"#d8cfc4",
     img:U("photo-1624222247344-550fb60583dc"), keys:["belt","حزام","حزام جلد"]},
    {id:24, ar:"كوفية صوف", en:"Wool Scarf", c:"acc", p:249, d:15, e:"🧣", bg:"#e0e0e0",
     img:U("photo-1520903920243-00d872a2d1c9"), keys:["scarf","كوفية","كوفيه","وشاح","سكارف"]}
  ];

  const norm = s => String(s || "").toLowerCase()
    .replace(/[ً-ٰٟ]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").trim();

  window.findProductImage = function(nameEn, nameAr, serverImg){
    if(serverImg && /^https?:\/\//i.test(serverImg)) return serverImg;
    const en = norm(nameEn), ar = norm(nameAr);

    // 1) exact match بالاسم الإنجليزي
    const exact = window.CATALOG.find(x => norm(x.en) === en && en);
    if(exact) return exact.img;

    // 2) exact match بالاسم العربي
    const exactAr = window.CATALOG.find(x => norm(x.ar) === ar && ar);
    if(exactAr) return exactAr.img;

    // 3) partial match بالاسم العربي (أطول اسم أولاً)
    const arMatches = window.CATALOG
      .filter(x => ar && ar.length >= 3 && (norm(x.ar).includes(ar) || ar.includes(norm(x.ar))))
      .sort((a,b) => norm(b.ar).length - norm(a.ar).length);
    if(arMatches.length) return arMatches[0].img;

    // 4) partial match بالاسم الإنجليزي
    const enMatches = window.CATALOG
      .filter(x => en && en.length >= 3 && (norm(x.en).includes(en) || en.includes(norm(x.en))))
      .sort((a,b) => norm(b.en).length - norm(a.en).length);
    if(enMatches.length) return enMatches[0].img;

    // 5) keywords match (الأطول أولاً عشان نتجنب التشابه زي كاب/تيشيرت)
    const pairs = [];
    window.CATALOG.forEach(x => x.keys.forEach(k => pairs.push([norm(k), x.img])));
    pairs.sort((a, b) => b[0].length - a[0].length);
    for(const [k, img] of pairs){
      if(k && k.length >= 3 && (en.includes(k) || ar.includes(k))) return img;
    }
    const FALLBACK = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect fill="#ece6d8" width="400" height="400"/><text x="50%" y="50%" font-size="100" text-anchor="middle" dominant-baseline="middle">🛍️</text></svg>`);
    return FALLBACK;
  };

  window.imgFallback = function(img){
    img.onerror = null;
    img.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect fill="#ece6d8" width="400" height="400"/><text x="50%" y="50%" font-size="100" text-anchor="middle" dominant-baseline="middle">🛍️</text></svg>`);
  };

  // تفعيل لمسة 3D تفاعلية ناعمة على كروت المنتجات إذا كانت موجودة في الصفحة
  function bind3DCards(){
    const cards = document.querySelectorAll("#grid .card");
    cards.forEach(card => {
      if(card.dataset.tiltBound) return;
      card.dataset.tiltBound = "1";
      card.addEventListener("pointermove", e => {
        if(e.pointerType !== "mouse") return;
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        const rx = (-py * 10).toFixed(2);
        const ry = (px * 10).toFixed(2);
        card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-6px)`;
      });
      card.addEventListener("pointerleave", () => {
        card.style.transform = "";
      });
    });
  }

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", () => {
      bind3DCards();
      const grid = document.getElementById("grid");
      if(grid) new MutationObserver(bind3DCards).observe(grid, {childList:true});
    });
  } else {
    bind3DCards();
    const grid = document.getElementById("grid");
    if(grid) new MutationObserver(bind3DCards).observe(grid, {childList:true});
  }
})();
