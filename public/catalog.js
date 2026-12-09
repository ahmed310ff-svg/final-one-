(function(){
  const U = id => "https://images.unsplash.com/" + id + "?w=800&q=85&auto=format&fit=crop";

  window.CATALOG = [
    // ملابس
    {ar:"تيشيرت قطن أبيض", en:"White Cotton T-Shirt", c:"clothes", p:299, d:15, e:"👕", bg:"#e8e1d8",
     img:U("photo-1521572163474-6864f9cf17ab"), keys:["t-shirt","tshirt","تيشيرت","تي شيرت","قطن"]},
    {ar:"بنطلون جينز", en:"Blue Denim Jeans", c:"clothes", p:699, d:20, e:"👖", bg:"#c9d6ea",
     img:U("photo-1542272604-787c3835535d"), keys:["jeans","denim","جينز","بنطلون"]},
    {ar:"هودي رمادي", en:"Grey Hoodie", c:"clothes", p:649, d:10, e:"🧥", bg:"#d6d6d6",
     img:U("photo-1556821840-3a63f95609a7"), keys:["hoodie","sweatshirt","هودي","سويت شيرت","جاكيت"]},
    {ar:"جوانتي جلد", en:"Leather Gloves", c:"clothes", p:249, d:15, e:"🧤", bg:"#e2cfb8",
     img:U("photo-1584464491033-06628f3a6b7b"), keys:["glove","جوانتي","جوانتى","قفاز","جونتي"]},
    {ar:"كوتشي أبيض", en:"White Sneakers", c:"clothes", p:1199, d:20, e:"👟", bg:"#ececec",
     img:U("photo-1549298916-b41d501d3772"), keys:["sneaker","shoe","كوتشي","كوتشى","حذاء","جزمة"]},
    {ar:"كاب", en:"Baseball Cap", c:"clothes", p:179, d:10, e:"🧢", bg:"#d9e3f0",
     img:U("photo-1588850561407-ed78c282e89b"), keys:["cap","كاب","طاقية","قبعة"]},

    // إلكترونيات
    {ar:"سماعة إيربودز لاسلكية", en:"Wireless Earbuds", c:"electronics", p:899, d:25, e:"🎧", bg:"#eef0f3",
     img:U("photo-1590658268037-6bf12165a8df"), keys:["earbud","airpod","ايربودز","إيربودز","سماعة اذن","سماعة أذن"]},
    {ar:"باور بانك 10000 مللي", en:"Power Bank 10000mAh", c:"electronics", p:549, d:15, e:"🔋", bg:"#d7e2f2",
     img:U("photo-1609091839311-d5365f9ff1c5"), keys:["power bank","powerbank","باور بانك","شاحن متنقل"]},
    {ar:"ساعة ذكية", en:"Smart Watch", c:"electronics", p:1499, d:20, e:"⌚", bg:"#e5e5e5",
     img:U("photo-1546868871-7041f2a55e12"), keys:["smart watch","smartwatch","ساعة ذكية","سمارت واتش"]},
    {ar:"ماوس لاسلكي", en:"Wireless Mouse", c:"electronics", p:279, d:10, e:"🖱️", bg:"#f0d9d9",
     img:U("photo-1527864550417-7fd91fc51a46"), keys:["mouse","ماوس","فأرة"]},
    {ar:"سماعة رأس لاسلكية", en:"Wireless Headphones", c:"electronics", p:1299, d:20, e:"🎧", bg:"#dcdcdc",
     img:U("photo-1505740420928-5e560c06d30e"), keys:["headphone","headset","هيدفون","سماعة رأس","سماعة راس"]},
    {ar:"سبيكر بلوتوث", en:"Bluetooth Speaker", c:"electronics", p:799, d:15, e:"🔊", bg:"#d5d9e0",
     img:U("photo-1608043152269-423dbba4e7e1"), keys:["speaker","سبيكر","سماعة بلوتوث","مكبر صوت"]},

    // المنزل
    {ar:"مج سيراميك", en:"Ceramic Mug", c:"home", p:119, d:10, e:"☕", bg:"#efe3d3",
     img:U("photo-1514228742587-6b1558fcca3d"), keys:["mug","cup","مج","كوب","مق"]},
    {ar:"أباجورة", en:"Table Lamp", c:"home", p:499, d:15, e:"💡", bg:"#f3ead8",
     img:U("photo-1507473885765-e6ed057f782c"), keys:["lamp","اباجورة","أباجورة","لمبة","أباجوره"]},
    {ar:"مخدة ديكور", en:"Throw Pillow", c:"home", p:199, d:10, e:"🛋️", bg:"#e6e6e6",
     img:U("photo-1584100936595-c0654b55a2e2"), keys:["pillow","cushion","مخدة","وسادة","كوشن"]},
    {ar:"نبتة في أصيص سيراميك", en:"Potted Plant", c:"home", p:229, d:10, e:"🪴", bg:"#dbe8d5",
     img:U("photo-1485955900006-10f4d324d411"), keys:["plant","نبتة","زرعة","أصيص","اصيص"]},
    {ar:"طقم شمع معطر", en:"Scented Candles Set", c:"home", p:249, d:20, e:"🕯️", bg:"#f0e0c8",
     img:U("photo-1602874801007-bd458bb1b8b6"), keys:["candle","شمع","شمعة"]},
    {ar:"طقم فوط قطن", en:"Cotton Towel Set", c:"home", p:399, d:15, e:"🧺", bg:"#ece8e1",
     img:U("photo-1616627561950-9f746e330187"), keys:["towel","فوطة","فوط","منشفة","بشكير"]},

    // إكسسوارات
    {ar:"نظارة شمس", en:"Sunglasses", c:"acc", p:449, d:20, e:"🕶️", bg:"#e9e9e9",
     img:U("photo-1572635196237-14b3f281503f"), keys:["sunglass","نظارة شمس","نضارة شمس","نظارة"]},
    {ar:"محفظة جلد", en:"Leather Wallet", c:"acc", p:329, d:15, e:"👛", bg:"#e3d2bd",
     img:U("photo-1627123424574-724758594e93"), keys:["wallet","محفظة","محفظه"]},
    {ar:"ساعة يد كلاسيك", en:"Classic Wrist Watch", c:"acc", p:1199, d:25, e:"⌚", bg:"#e8dcc4",
     img:U("photo-1524592094714-0f0654e20314"), keys:["wrist watch","wristwatch","ساعة يد","ساعه يد","ساعة"]},
    {ar:"شنطة ظهر", en:"Backpack", c:"acc", p:649, d:15, e:"🎒", bg:"#d9d9d9",
     img:U("photo-1553062407-98eeb64c6a62"), keys:["backpack","bag","شنطة","شنطه","حقيبة"]},
    {ar:"حزام جلد", en:"Leather Belt", c:"acc", p:229, d:10, e:"👔", bg:"#d8cfc4",
     img:U("photo-1624222247344-550fb60583dc"), keys:["belt","حزام","حزام جلد"]},
    {ar:"كوفية صوف", en:"Wool Scarf", c:"acc", p:249, d:15, e:"🧣", bg:"#e0e0e0",
     img:U("photo-1520903920243-00d872a2d1c9"), keys:["scarf","كوفية","كوفيه","وشاح","سكارف"]}
  ];

  const norm = s => String(s || "").toLowerCase()
    .replace(/[ً-ٰٟ]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").trim();

  window.findProductImage = function(nameEn, nameAr, serverImg){
    if(serverImg && /^https?:\/\//i.test(serverImg)) return serverImg;
    const en = norm(nameEn), ar = norm(nameAr);
    const exact = window.CATALOG.find(x => norm(x.en) === en && en);
    if(exact) return exact.img;
    const pairs = [];
    window.CATALOG.forEach(x => x.keys.forEach(k => pairs.push([norm(k), x.img])));
    pairs.sort((a, b) => b[0].length - a[0].length);
    for(const [k, img] of pairs){
      if(k && (en.includes(k) || ar.includes(k))) return img;
    }
    return "";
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
