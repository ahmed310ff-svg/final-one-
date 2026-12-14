-- ترحيل لمرة واحدة: اجعل استرداد مخزون الطلب عند الإلغاء آمناً وذرّياً.
-- القيمة الافتراضية 1 تحمي الطلبات القديمة (بما فيها الملغاة) من إعادة رد المخزون.
ALTER TABLE orders ADD COLUMN stock_restored_at INTEGER NOT NULL DEFAULT 1;
