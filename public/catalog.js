javascript
// كتالوج المنتجات الجاهزة + صورة مخصوصة لكل منتج.
// الصفحتين (المتجر ولوحة التحكم) بيقروا من الملف ده.
// - img: صورة المنتج نفسه (من Unsplash، مجانية الاستخدام).
// - keys: كلمات لو موجودة في اسم أي منتج (عربي أو إنجليزي) هتتحط له نفس الصورة،
//   عشان لو ضفت منتج بإيدك من لوحة التحكم باسم "جوانتي" مثلًا ياخد صورة جوانتي.
(function(){
  const U = id => "https://images.unsplash.com/" + id + "?w=700&q=80&auto=format&fit=crop";

  window.CATALOG = [
    // ملابس
    {ar:"تيشيرت قطن أبيض", en:"White Cotton T-Shirt", c:"clothes", p:299, d:15, e:"👕", bg:"#e8e1d8",
     img:U("photo-1564859228273-274232fdb516"), keys:["t-shirt","tshirt","تيشيرت","تي شيرت"]},
    {ar:"بنطلون جينز", en:"Blue Denim Jeans", c:"clothes", p:699, d:20, e:"👖", bg:"#c9d6ea",
     img:U("photo-1624378440847-4a64ee1a889d"), keys:["jeans","denim","جينز"]},
    {ar:"هودي رمادي", en:"Grey Hoodie", c:"clothes", p:649, d:10, e:"🧥", bg:"#d6d6d6",
     img:U("photo-1593979189584-cb269cecc9ad"), keys:["hoodie","sweatshirt","هودي","سويت شيرت"]},
    {ar:"جوانتي جلد", en:"Leather Gloves", c:"clothes", p:249, d:15, e:"🧤", bg:"#e2cfb8",
     img:U("photo-1629294636960-499e383fb2e1"), keys:["glove","جوانتي","جوانتى","قفاز","جونتي"]},
    {ar:"كوتشي أبيض", en:"White Sneakers", c:"clothes", p:1199, d:20, e:"👟", bg:"#ececec",
     img:U("photo-1634671494478-18ae96453241"), keys:["sneaker","shoe","كوتشي","كوتشى","حذاء","جزمة"]},
    {ar:"كاب", en:"Baseball Cap", c:"clothes", p:179, d:10, e:"🧢", bg:"#d9e3f0",
     img:U("photo-1618914729549-2c9afb0558df"), keys:["cap","كاب","طاقية","قبعة"]},

    // إلكترونيات
    {ar:"سماعة إيربودز لاسلكية", en:"Wireless Earbuds", c:"electronics", p:899, d:25, e:"🎧", bg:"#eef0f3",
     img:U("photo-1525825691042-e14d9042fc70"), keys:["earbud","airpod","ايربودز","إيربودز","سماعة اذن","سماعة أذن"]},
    {ar:"باور بانك 10000 مللي", en:"Power Bank 10000mAh", c:"electronics", p:549, d:15, e:"🔋", bg:"#d7e2f2",
     img:U("photo-1587133454235-762b65c9f5c0"), keys:["power bank","powerbank","باور بانك","شاحن متنقل"]},
    {ar:"ساعة ذكية", en:"Smart Watch", c:"electronics", p:1499, d:20, e:"⌚", bg:"#e5e5e5",
     img:U("photo-1551816230-ef5deaed4a26"), keys:["smart watch","smartwatch","ساعة ذكية","سمارت واتش"]},
    {ar:"ماوس لاسلكي", en:"Wireless Mouse", c:"electronics", p:279, d:10, e:"🖱️", bg:"#f0d9d9",
     img:U("photo-1585816517178-2398c69d12c6"), keys:["mouse","ماوس","فأرة"]},
    {ar:"سماعة رأس لاسلكية", en:"Wireless Headphones", c:"electronics", p:1299, d:20, e:"🎧", bg:"#dcdcdc",
     img:U("photo-1553774661-0651f14b2da4"), keys:["headphone","headset","هيدفون","سماعة رأس","سماعة راس"]},
    {ar:"سبيكر بلوتوث", en:"Bluetooth Speaker", c:"electronics", p:799, d:15, e:"🔊", bg:"#d5d9e0",
     img:U("photo-1549400854-b4300f444934"), keys:["speaker","سبيكر","سماعة بلوتوث","مكبر صوت"]},

    // المنزل
    {ar:"مج سيراميك", en:"Ceramic Mug", c:"home", p:119, d:10, e:"☕", bg:"#efe3d3",
     img:U("photo-1617902206819-ec9955c8fa44"), keys:["mug","cup","مج","كوب","مق"]},
    {ar:"أباجورة", en:"Table Lamp", c:"home", p:499, d:15, e:"💡", bg:"#f3ead8",
     img:U("photo-1603959763292-7108b18f9dfb"), keys:["lamp","اباجورة","أباجورة","لمبة","أباجوره"]},
    {ar:"مخدة ديكور", en:"Throw Pillow", c:"home", p:199, d:10, e:"🛋️", bg:"#e6e6e6",
     img:U("photo-1629949009765-40fc74c9ec21"), keys:["pillow","cushion","مخدة","وسادة","كوشن"]},
    {ar:"نبتة في أصيص سيراميك", en:"Potted Plant", c:"home", p:229, d:10, e:"🪴", bg:"#dbe8d5",
     img:U("photo-1613372998667-b83ab5bbe081"), keys:["plant","نبتة","زرعة","أصيص","اصيص"]},
    {ar:"طقم شمع معطر", en:"Scented Candles Set", c:"home", p:249, d:20, e:"🕯️", bg:"#f0e0c8",
     img:U("photo-1643122966676-29e8597257f7"), keys:["candle","شمع","شمعة"]},
    {ar:"طقم فوط قطن", en:"Cotton Towel Set", c:"home", p:399, d:15, e:"🧺", bg:"#ece8e1",
     img:U("photo-1527986654082-0b5b3fef2632"), keys:["towel","فوطة","فوط","منشفة","بشكير"]},

    // إكسسوارات
    {ar:"نظارة شمس", en:"Sunglasses", c:"acc", p:449, d:20, e:"🕶️", bg:"#e9e9e9",
     img:U("photo-1526887520775-4b14b8aed897"), keys:["sunglass","نظارة شمس","نضارة شمس"]},
    {ar:"محفظة جلد", en:"Leather Wallet", c:"acc", p:329, d:15, e:"👛", bg:"#e3d2bd",
     img:U("photo-1512415073221-64c70eee25bc"), keys:["wallet","محفظة","محفظه"]},
    {ar:"ساعة يد كلاسيك", en:"Classic Wrist Watch", c:"acc", p:1199, d:25, e:"⌚", bg:"#e8dcc4",
     img:U("photo-1623998021450-85c29c644e0d"), keys:["wrist watch","wristwatch","ساعة يد","ساعه يد"]},
    {ar:"شنطة ظهر", en:"Backpack", c:"acc", p:649, d:15, e:"🎒", bg:"#d9d9d9",
     img:U("photo-1681334921874-5bafe8acf433"), keys:["backpack","bag","شنطة","شنطه","حقيبة"]},
    {ar:"حزام جلد", en:"Leather Belt", c:"acc", p:229, d:10, e:"👔", bg:"#d8cfc4",
     img:U("photo-1667284152843-024e91829ad3"), keys:["belt","حزام","حزام جلد"]},
    {ar:"كوفية صوف", en:"Wool Scarf", c:"acc", p:249, d:15, e:"🧣", bg:"#e0e0e0",
     img:U("photo-1535973681369-9bab43e34068"), keys:["scarf","كوفية","كوفيه","وشاح","سكارف"]}
  ];

  const norm = s => String(s || "").toLowerCase()
    .replace(/[ً-ٰٟ]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").trim();

  // بيرجّع صورة المنتج: (1) صورة جاية من السيرفر لو موجودة، (2) تطابق اسم إنجليزي،
  // (3) كلمة مفتاحية في الاسم. لو مفيش تطابق بيرجّع "" ومش بيحط صورة غلط.
  window.findProductImage = function(nameEn, nameAr, serverImg){
    if(serverImg && /^https?:\/\//i.test(serverImg)) return serverImg;
    const en = norm(nameEn), ar = norm(nameAr);
    const exact = window.CATALOG.find(x => norm(x.en) === en && en);
    if(exact) return exact.img;
    // الكلمات الأطول الأول عشان "ساعة ذكية" تكسب قبل "ساعة"
    const pairs = [];
    window.CATALOG.forEach(x => x.keys.forEach(k => pairs.push([norm(k), x.img])));
    pairs.sort((a, b) => b[0].length - a[0].length);
    for(const [k, img] of pairs){
      if(k && (en.includes(k) || ar.includes(k))) return img;
    }
    return "";
  };
})();
[cite: 11]
