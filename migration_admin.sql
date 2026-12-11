-- شغّل الملف ده مرة واحدة في D1 Console على قاعدتك الحالية (store-db)
-- يضيف الأعمدة الجديدة من غير ما يمسح اليوزرز الموجودين..
-- لو عمود موجود بالفعل هتلاقي error — تجاهله وكمل باقي الأوامر واحد واحد لو لزم.

-- أعمدة المنتجات الجديدة (شغّل كل ALTER لوحده لو حصلت مشكلة)
ALTER TABLE products ADD COLUMN stock INTEGER NOT NULL DEFAULT 100;
ALTER TABLE products ADD COLUMN sizes TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN colors TEXT NOT NULL DEFAULT '[]';

-- أعمدة الطلبات
ALTER TABLE orders ADD COLUMN governorate TEXT;
ALTER TABLE order_items ADD COLUMN size TEXT;
ALTER TABLE order_items ADD COLUMN color TEXT;

-- تحديث المنتجات الموجودة بقيم افتراضية مناسبة
UPDATE products SET
  stock = 50,
  sizes = '["S","M","L","XL","XXL"]',
  colors = '["أبيض","أسود","كحلي","رمادي"]'
WHERE category = 'clothes' AND (name_ar LIKE '%تيشيرت%' OR name_en LIKE '%T-shirt%' OR name_en LIKE '%Tshirt%');

UPDATE products SET
  stock = 30,
  sizes = '["M","L","XL","XXL"]',
  colors = '["أسود","كحلي","بيج"]'
WHERE category = 'clothes' AND (name_ar LIKE '%جاكيت%' OR name_en LIKE '%jacket%' OR name_en LIKE '%Hoodie%' OR name_ar LIKE '%هودي%');

UPDATE products SET
  stock = 40,
  sizes = '["40","41","42","43","44","45"]',
  colors = '["أبيض","أسود","رمادي"]'
WHERE category = 'clothes' AND (name_ar LIKE '%حذاء%' OR name_ar LIKE '%كوتشي%' OR name_en LIKE '%Sneaker%' OR name_en LIKE '%Shoe%');

UPDATE products SET
  stock = 80,
  sizes = '[]',
  colors = '["أسود","أبيض"]'
WHERE category = 'electronics' AND (name_ar LIKE '%سماعة%' OR name_en LIKE '%headphone%' OR name_en LIKE '%earbud%');

UPDATE products SET
  stock = 25,
  sizes = '[]',
  colors = '["أسود","فضي"]'
WHERE category = 'electronics' AND (name_ar LIKE '%ساعة%' OR name_en LIKE '%watch%');

UPDATE products SET
  stock = 55,
  sizes = '[]',
  colors = '["أسود","كحلي","رمادي"]'
WHERE category = 'acc' AND (name_ar LIKE '%حقيبة%' OR name_ar LIKE '%شنطة%' OR name_en LIKE '%Backpack%' OR name_en LIKE '%bag%');

UPDATE products SET
  stock = 90,
  sizes = '[]',
  colors = '["أسود","بني"]'
WHERE category = 'acc' AND (name_ar LIKE '%نظارة%' OR name_en LIKE '%Sunglass%');

UPDATE products SET
  stock = 75,
  sizes = '[]',
  colors = '["بني","أسود"]'
WHERE category = 'acc' AND (name_ar LIKE '%محفظة%' OR name_en LIKE '%Wallet%');

-- باقي المنتجات
UPDATE products SET stock = 100 WHERE stock IS NULL;
UPDATE products SET sizes = '[]' WHERE sizes IS NULL OR sizes = '';
UPDATE products SET colors = '[]' WHERE colors IS NULL OR colors = '';

-- خلي حسابك أدمن (غيّر الرقم)
-- UPDATE users SET is_admin = 1 WHERE id = '01012345678';
