
window.MN={
 money:n=>Number(n||0).toLocaleString("ar-EG")+" ج.م",
 esc:s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),
 img:p=>(p.img||(p.images||[])[0]||""),
 price:p=>Math.round(Number(p.p||0)*(100-Number(p.d||0))/100),
 card:p=>`<article class="mn-product"><a class="mn-product-img" href="/product.html?id=${encodeURIComponent(p.id)}">${MN.img(p)?`<img src="${MN.esc(MN.img(p))}" loading="lazy" alt="${MN.esc(p.ar)}">`:`<div style="height:100%;display:grid;place-items:center;font-size:40px">${MN.esc(p.e||"✧")}</div>`}</a><a class="mn-product-title" href="/product.html?id=${encodeURIComponent(p.id)}">${MN.esc(p.ar||p.en||"منتج")}</a><div class="mn-product-meta"><span>${MN.esc(p.c||"مختارات")}</span><span class="mn-price">${MN.money(MN.price(p))}</span></div></article>`,
 async products(){let r=await fetch("/api/products",{cache:"no-store"});let d=await r.json();if(!d.ok)throw Error("تعذر تحميل المنتجات");return d.products||[]},
 async me(){let r=await fetch("/api/me",{cache:"no-store"});return r.ok?await r.json():null}
};
