-- ترحيل قاعدة D1 قديمة (ألوان داخل عمود variants) إلى النموذج الجديد:
-- كل لون = صف منتج مستقل داخل جدول products، ويربطهم group_key.
-- نفّذه مرة واحدة فقط على القاعدة القديمة. خذ نسخة احتياطية قبل التنفيذ.
-- لا تنفّذه على قاعدة أُنشئت بـ schema.sql الجديد.

ALTER TABLE products ADD COLUMN group_key TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN color_name TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN color_hex TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN size_stock TEXT NOT NULL DEFAULT '{}';
ALTER TABLE products ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

-- 1) اللون الثاني فما بعد يصبح صف منتج جديد (يرث بيانات المنتج الأصلي)
INSERT INTO products (group_key, color_name, color_hex, name_ar, name_en, category, price, discount, emoji, bg_color,
                      active, stock, size_stock, image_url, images, description_ar, description_en,
                      rating_avg, reviews_count, sort_order, created_at, variants, colors, sizes)
SELECT 'g' || p.id,
       COALESCE(json_extract(j.value, '$.name'), ''),
       COALESCE(json_extract(j.value, '$.hex'), ''),
       p.name_ar, p.name_en, p.category, p.price, p.discount, p.emoji, p.bg_color,
       p.active,
       COALESCE((SELECT SUM(k.value) FROM json_each(json_extract(j.value, '$.sizes')) k), 0),
       COALESCE((SELECT json_group_object(k.key, k.value) FROM json_each(json_extract(j.value, '$.sizes')) k WHERE k.key != ''), '{}'),
       COALESCE(json_extract(j.value, '$.images[0]'), ''),
       COALESCE(json_extract(j.value, '$.images'), '[]'),
       COALESCE(p.description_ar, ''), COALESCE(p.description_en, ''),
       p.rating_avg, p.reviews_count, CAST(j.key AS INTEGER), p.created_at, '[]', '[]', '[]'
FROM products p, json_each(p.variants) j
WHERE json_valid(p.variants) AND json_array_length(p.variants) > 1 AND CAST(j.key AS INTEGER) >= 1;

-- 2) المنتج الأصلي يصبح اللون الأول
UPDATE products SET
  group_key  = 'g' || id,
  color_name = COALESCE(json_extract(variants, '$[0].name'), ''),
  color_hex  = COALESCE(json_extract(variants, '$[0].hex'), ''),
  stock      = COALESCE((SELECT SUM(k.value) FROM json_each(json_extract(variants, '$[0].sizes')) k), stock),
  size_stock = COALESCE((SELECT json_group_object(k.key, k.value) FROM json_each(json_extract(variants, '$[0].sizes')) k WHERE k.key != ''), '{}'),
  images     = COALESCE(json_extract(variants, '$[0].images'), images),
  image_url  = COALESCE(NULLIF(json_extract(variants, '$[0].images[0]'), ''), image_url, ''),
  sort_order = 0
WHERE json_valid(variants) AND json_array_length(variants) >= 1 AND group_key = '';

-- 3) أي منتج قديم بلا variants يبقى منتجًا مستقلًا بنفس مخزونه
UPDATE products SET group_key = 'g' || id WHERE group_key = '';

-- 4) تنظيف: لا نحتاج الأعمدة القديمة (تُترك في الجدول لكن لم تعد تُستخدم)
UPDATE products SET variants = '[]', colors = '[]', sizes = '[]';

-- 5) فهارس
CREATE INDEX IF NOT EXISTS idx_products_group ON products(group_key);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);

-- ملاحظات:
--  * التقييمات القديمة محفوظة على المنتج الأصلي (أصغر id في المجموعة) وتظهر لكل ألوان المنتج.
--  * الطلبات القديمة تحتفظ باسم اللون في order_items.color؛ إلغاؤها يرجّع المخزون للون المطابق.
