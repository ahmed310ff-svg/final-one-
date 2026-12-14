-- هذا الملف لتنصيب جديد بالكامل على قاعدة D1 فارغة. نفّذه مرة واحدة فقط.
-- قواعد الإصدارات القديمة جداً تحتاج مراجعة وترحيلاً مخصصاً قبل استخدام هذا المخطط.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  password_iterations INTEGER NOT NULL DEFAULT 100000,
  is_admin INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  customer_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  comment_banned_until INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS order_submit_guard (
  user_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_expires ON sessions(user_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS attempts (
  key TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_key_ts ON attempts(key, ts);
CREATE INDEX IF NOT EXISTS idx_attempts_ts ON attempts(ts);

-- المنتجات: كل لون = منتج مستقل (سعر/مقاسات/مخزون/صور خاصة به).
-- group_key يربط الألوان المتشابهة ليعرضها المتجر كمنتج واحد بخيارات ألوان.
-- size_stock: {"S":10,"M":5}  — لو المنتج بلا مقاسات تكون القيمة {} والكمية في stock.
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_key TEXT NOT NULL,
  color_name TEXT NOT NULL DEFAULT '',
  color_hex TEXT NOT NULL DEFAULT '',
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  emoji TEXT NOT NULL DEFAULT '🛍️',
  bg_color TEXT NOT NULL DEFAULT '#e8e1d8',
  active INTEGER NOT NULL DEFAULT 1,
  stock INTEGER NOT NULL DEFAULT 0,
  size_stock TEXT NOT NULL DEFAULT '{}',
  image_url TEXT NOT NULL DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  rating_avg REAL NOT NULL DEFAULT 0,
  reviews_count INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_group ON products(group_key);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL,
  governorate TEXT,
  subtotal INTEGER NOT NULL,
  shipping INTEGER NOT NULL,
  total INTEGER NOT NULL,
  coupon_id INTEGER,
  coupon_code TEXT,
  discount_amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT DEFAULT '',
  shipping_company TEXT DEFAULT '',
  tracking_number TEXT DEFAULT '',
  estimated_delivery TEXT DEFAULT '',
  admin_note TEXT DEFAULT '',
  stock_restored_at INTEGER NOT NULL DEFAULT 1,
  tracking_code TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_code ON orders(tracking_code) WHERE tracking_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  size TEXT,
  color TEXT
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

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

CREATE TABLE IF NOT EXISTS wishlist (
  user_id TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist(user_id);

CREATE TABLE IF NOT EXISTS violations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  product_id INTEGER,
  original_text TEXT NOT NULL,
  normalized_text TEXT,
  violation_type TEXT NOT NULL DEFAULT 'profanity',
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  admin_note TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_violations_user ON violations(user_id);
CREATE INDEX IF NOT EXISTS idx_violations_status ON violations(status);

CREATE TABLE IF NOT EXISTS banned_patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pattern TEXT NOT NULL UNIQUE,
  note TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO banned_patterns (pattern, note, active, created_at) VALUES
('كس امك', 'شتيمة', 1, strftime('%s','now')*1000),
('كس اختك', 'شتيمة', 1, strftime('%s','now')*1000),
('ابن المتناكه', 'شتيمة', 1, strftime('%s','now')*1000),
('شرموطه', 'شتيمة', 1, strftime('%s','now')*1000),
('متناكه', 'شتيمة', 1, strftime('%s','now')*1000),
('زب', 'شتيمة', 1, strftime('%s','now')*1000),
('كسم', 'شتيمة', 1, strftime('%s','now')*1000),
('عرص', 'شتيمة', 1, strftime('%s','now')*1000),
('خول', 'شتيمة', 1, strftime('%s','now')*1000),
('fuck', 'english', 1, strftime('%s','now')*1000),
('shit', 'english', 1, strftime('%s','now')*1000),
('bitch', 'english', 1, strftime('%s','now')*1000),
('http://', 'رابط', 1, strftime('%s','now')*1000),
('https://', 'رابط', 1, strftime('%s','now')*1000),
('www.', 'رابط', 1, strftime('%s','now')*1000);



-- لا تُدرج منتجات تجريبية تلقائياً في قاعدة الإنتاج. استخدم SEED_DEMO_PRODUCTS.sql اختيارياً للمعاينة.



-- Customer tools and operational records (fresh-install schema)
CREATE TABLE IF NOT EXISTS customer_addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, label TEXT DEFAULT 'المنزل',
  customer_name TEXT NOT NULL, phone TEXT NOT NULL, governorate TEXT NOT NULL, address TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_user ON customer_addresses(user_id);

CREATE TABLE IF NOT EXISTS order_status_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, old_status TEXT, new_status TEXT NOT NULL,
  note TEXT DEFAULT '', created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_history_order ON order_status_history(order_id, created_at);


CREATE TABLE IF NOT EXISTS abandoned_carts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, cart_json TEXT NOT NULL, updated_at INTEGER NOT NULL, recovered_at INTEGER,
  UNIQUE(user_id)
);



-- Coupons and redemption ledger
CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  discount_type TEXT NOT NULL CHECK(discount_type IN ('percent','fixed')),
  discount_value INTEGER NOT NULL CHECK(discount_value > 0),
  min_order INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER,
  usage_limit INTEGER,
  uses_count INTEGER NOT NULL DEFAULT 0,
  per_user_limit INTEGER NOT NULL DEFAULT 1,
  starts_at INTEGER,
  ends_at INTEGER,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coupons_active_code ON coupons(code, active);
CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coupon_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  order_id INTEGER NOT NULL UNIQUE,
  discount_amount INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user ON coupon_redemptions(coupon_id,user_id);

CREATE TABLE IF NOT EXISTS coupon_user_usage (
  coupon_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  uses_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (coupon_id,user_id)
);


-- Admin operations and audit trail
CREATE TABLE IF NOT EXISTS admin_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT, details TEXT DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON admin_activity(created_at DESC);
CREATE TABLE IF NOT EXISTS inventory_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, delta INTEGER NOT NULL, size TEXT DEFAULT '', note TEXT DEFAULT '', admin_id TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_product ON inventory_logs(product_id,created_at DESC);

CREATE TABLE IF NOT EXISTS store_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_at INTEGER NOT NULL);


-- Guards used by the atomic order-creation batch. Any invalid reservation aborts the full D1 transaction.
CREATE TRIGGER IF NOT EXISTS trg_products_no_negative_stock
BEFORE UPDATE OF stock,size_stock ON products
WHEN NEW.stock < 0 OR EXISTS (SELECT 1 FROM json_each(NEW.size_stock) WHERE CAST(value AS INTEGER) < 0)
BEGIN SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK'); END;

CREATE TRIGGER IF NOT EXISTS trg_coupon_global_limit
BEFORE UPDATE OF uses_count ON coupons
WHEN NEW.usage_limit IS NOT NULL AND NEW.uses_count > NEW.usage_limit
BEGIN SELECT RAISE(ABORT, 'COUPON_LIMIT_REACHED'); END;

CREATE TRIGGER IF NOT EXISTS trg_coupon_user_limit_insert
BEFORE INSERT ON coupon_user_usage
WHEN NEW.uses_count > COALESCE((SELECT per_user_limit FROM coupons WHERE id=NEW.coupon_id), 1)
BEGIN SELECT RAISE(ABORT, 'COUPON_USER_LIMIT_REACHED'); END;
CREATE TRIGGER IF NOT EXISTS trg_coupon_user_limit_update
BEFORE UPDATE OF uses_count ON coupon_user_usage
WHEN NEW.uses_count > COALESCE((SELECT per_user_limit FROM coupons WHERE id=NEW.coupon_id), 1)
BEGIN SELECT RAISE(ABORT, 'COUPON_USER_LIMIT_REACHED'); END;

CREATE TRIGGER IF NOT EXISTS trg_order_coupon_valid
BEFORE INSERT ON orders
WHEN NEW.coupon_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM coupons c WHERE c.id=NEW.coupon_id AND c.active=1 AND c.code=NEW.coupon_code AND (c.starts_at IS NULL OR c.starts_at<=NEW.created_at) AND (c.ends_at IS NULL OR c.ends_at>=NEW.created_at))
BEGIN SELECT RAISE(ABORT, 'COUPON_INACTIVE'); END;

CREATE TRIGGER IF NOT EXISTS trg_order_item_product_valid
BEFORE INSERT ON order_items
WHEN NOT EXISTS (SELECT 1 FROM products p WHERE p.id=NEW.product_id AND p.active=1 AND p.name_ar=NEW.name AND COALESCE(p.color_name,'')=COALESCE(NEW.color,'') AND NEW.price=CAST(ROUND(p.price*(100-MAX(0,MIN(90,p.discount)))/100.0) AS INTEGER) AND ((COALESCE(NEW.size,'')='' AND p.size_stock='{}') OR (COALESCE(NEW.size,'')<>'' AND EXISTS (SELECT 1 FROM json_each(p.size_stock) WHERE key=NEW.size))))
BEGIN SELECT RAISE(ABORT, 'PRODUCT_UNAVAILABLE'); END;
