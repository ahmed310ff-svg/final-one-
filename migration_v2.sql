-- migration_v2.sql
-- شغّل الأوامر واحد واحد في D1 Console لو ظهر خطأ إن العمود موجود.

-- صور ووصف وتقييم للمنتجات
ALTER TABLE products ADD COLUMN image_url TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN images TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN description_ar TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN description_en TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN rating_avg REAL NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN reviews_count INTEGER NOT NULL DEFAULT 0;

-- جدول التقييمات
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
  comment TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE(product_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);

-- قائمة المفضلة
CREATE TABLE IF NOT EXISTS wishlist (
  user_id TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist(user_id);

-- كود تتبع اختياري للطلبات (نفس رقم الطلب حالياً، جاهز للتوسع)
ALTER TABLE orders ADD COLUMN notes TEXT DEFAULT '';
