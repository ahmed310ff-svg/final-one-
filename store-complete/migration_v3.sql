-- migration_v3.sql
-- متغيرات الألوان المستقلة + نظام الإشراف على التعليقات
-- شغّل الأوامر واحد واحد في D1 Console لو ظهر خطأ إن العمود/الجدول موجود.

-- 1) عمود المتغيرات المستقلة لكل لون (صور + مقاسات + مخزون لكل مقاس)
ALTER TABLE products ADD COLUMN variants TEXT NOT NULL DEFAULT '[]';

-- 2) حظر التعليقات على مستوى المستخدم
ALTER TABLE users ADD COLUMN comment_banned_until INTEGER NOT NULL DEFAULT 0;

-- 3) جدول سجل المخالفات
CREATE TABLE IF NOT EXISTS violations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  product_id INTEGER,
  original_text TEXT NOT NULL,
  normalized_text TEXT,
  violation_type TEXT NOT NULL DEFAULT 'profanity',
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open | closed | banned
  admin_note TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_violations_user ON violations(user_id);
CREATE INDEX IF NOT EXISTS idx_violations_status ON violations(status);
CREATE INDEX IF NOT EXISTS idx_violations_created ON violations(created_at);

-- 4) جدول كلمات/أنماط محظورة (قابل للإدارة)
CREATE TABLE IF NOT EXISTS banned_patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pattern TEXT NOT NULL UNIQUE,
  note TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

-- قائمة أولية (أمثلة — أضف/عدّل من الداشبورد لاحقاً)
INSERT OR IGNORE INTO banned_patterns (pattern, note, active, created_at) VALUES
('كس امك', 'شتيمة', 1, strftime('%s','now')*1000),
('كس اختك', 'شتيمة', 1, strftime('%s','now')*1000),
('ابن المتناكه', 'شتيمة', 1, strftime('%s','now')*1000),
('ابن الشرموطه', 'شتيمة', 1, strftime('%s','now')*1000),
('شرموطه', 'شتيمة', 1, strftime('%s','now')*1000),
('متناكه', 'شتيمة', 1, strftime('%s','now')*1000),
('زب', 'شتيمة', 1, strftime('%s','now')*1000),
('كسم', 'شتيمة', 1, strftime('%s','now')*1000),
('يلعن', 'شتيمة', 1, strftime('%s','now')*1000),
('عرص', 'شتيمة', 1, strftime('%s','now')*1000),
('خول', 'شتيمة', 1, strftime('%s','now')*1000),
('منيوك', 'شتيمة', 1, strftime('%s','now')*1000),
('نيك', 'شتيمة', 1, strftime('%s','now')*1000),
('طيز', 'شتيمة', 1, strftime('%s','now')*1000),
('شرموط', 'شتيمة', 1, strftime('%s','now')*1000),
('قحبه', 'شتيمة', 1, strftime('%s','now')*1000),
('قحبة', 'شتيمة', 1, strftime('%s','now')*1000),
('fuck', 'english', 1, strftime('%s','now')*1000),
('shit', 'english', 1, strftime('%s','now')*1000),
('bitch', 'english', 1, strftime('%s','now')*1000),
('asshole', 'english', 1, strftime('%s','now')*1000),
('http://', 'رابط غير مسموح', 1, strftime('%s','now')*1000),
('https://', 'رابط غير مسموح', 1, strftime('%s','now')*1000),
('www.', 'رابط غير مسموح', 1, strftime('%s','now')*1000);

-- ملاحظة: بعد تشغيل المايجريشن، يمكن تشغيل سكربت تحويل للبيانات القديمة من colors/sizes إلى variants عبر API الأدمن أو يدوياً.
