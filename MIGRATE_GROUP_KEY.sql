-- تشغيل مرة واحدة على D1 الحالية لإضافة أعمدة العائلة/اللون
-- آمن لو الأعمدة موجودة مسبقاً (سيفشل السطر فقط — نفّذ سطراً سطراً لو لزم)

ALTER TABLE products ADD COLUMN group_key TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN color_name TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN color_hex TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_products_group ON products(group_key);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);

-- تعبئة أولية: كل منتج بمفرده كعائلة، واستخراج اللون من variants إن وُجد
-- (اختياري — يمكن تركه للوحة التحكم)
