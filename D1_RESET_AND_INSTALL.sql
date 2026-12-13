-- تحذير: يحذف كل الجداول والبيانات ثم ينشئها من جديد.
DROP TABLE IF EXISTS coupon_user_usage;
DROP TABLE IF EXISTS coupon_redemptions;
DROP TABLE IF EXISTS coupons;
DROP TABLE IF EXISTS abandoned_carts;
DROP TABLE IF EXISTS order_status_history;
DROP TABLE IF EXISTS customer_addresses;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS wishlist;
DROP TABLE IF EXISTS violations;
DROP TABLE IF EXISTS banned_patterns;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS attempts;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;

-- هذا الملف لتنصيب جديد بالكامل على قاعدة D1 فارغة. نفّذه مرة واحدة فقط.
-- لو عندك قاعدة قديمة بالنموذج السابق (variants) استخدم MIGRATE_TO_COLOR_PRODUCTS.sql بدل هذا الملف.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  customer_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  comment_banned_until INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  key TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_key_ts ON attempts(key, ts);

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
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);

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



-- بيانات أولية: كل لون صف منتج مستقل داخل مجموعته
INSERT INTO products (group_key,color_name,color_hex,name_ar,name_en,category,price,discount,emoji,bg_color,active,stock,size_stock,image_url,images,description_ar,description_en,sort_order,created_at) VALUES
('tshirt-cotton','أبيض','#f5f5f5','تيشيرت قطن فاخر','Premium Cotton T-shirt','clothes',280,15,'👕','#bbf7d0',1,40,'{"S":8,"M":12,"L":10,"XL":6,"XXL":4}','https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=85&auto=format&fit=crop","https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=85&auto=format&fit=crop"]','تيشيرت قطن 100% مريح وأنيق للاستخدام اليومي، خامات عالية الجودة.','100% premium cotton comfortable everyday t-shirt.',0,strftime('%s','now')*1000),
('tshirt-cotton','أسود','#111111','تيشيرت قطن فاخر','Premium Cotton T-shirt','clothes',280,15,'👕','#bbf7d0',1,30,'{"S":5,"M":10,"L":8,"XL":5,"XXL":2}','https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&q=85&auto=format&fit=crop"]','تيشيرت قطن 100% مريح وأنيق للاستخدام اليومي، خامات عالية الجودة.','100% premium cotton comfortable everyday t-shirt.',1,strftime('%s','now')*1000),
('tshirt-cotton','أحمر','#c0392b','تيشيرت قطن فاخر','Premium Cotton T-shirt','clothes',280,15,'👕','#bbf7d0',1,19,'{"S":4,"M":6,"L":5,"XL":3,"XXL":1}','https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=85&auto=format&fit=crop"]','تيشيرت قطن 100% مريح وأنيق للاستخدام اليومي، خامات عالية الجودة.','100% premium cotton comfortable everyday t-shirt.',2,strftime('%s','now')*1000),
('tshirt-cotton','أخضر','#27ae60','تيشيرت قطن فاخر','Premium Cotton T-shirt','clothes',280,15,'👕','#bbf7d0',1,15,'{"S":3,"M":5,"L":4,"XL":2,"XXL":1}','https://images.unsplash.com/photo-1622445275576-721325763afe?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1622445275576-721325763afe?w=800&q=85&auto=format&fit=crop"]','تيشيرت قطن 100% مريح وأنيق للاستخدام اليومي، خامات عالية الجودة.','100% premium cotton comfortable everyday t-shirt.',3,strftime('%s','now')*1000),
('tshirt-cotton','أسمر','#8B4513','تيشيرت قطن فاخر','Premium Cotton T-shirt','clothes',280,15,'👕','#bbf7d0',1,11,'{"S":2,"M":4,"L":3,"XL":2,"XXL":0}','https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=800&q=85&auto=format&fit=crop"]','تيشيرت قطن 100% مريح وأنيق للاستخدام اليومي، خامات عالية الجودة.','100% premium cotton comfortable everyday t-shirt.',4,strftime('%s','now')*1000),
('hoodie-winter','أسود','#1a1a1a','هودي شتوي','Winter Hoodie','clothes',650,12,'🧥','#fde68a',1,22,'{"M":6,"L":8,"XL":5,"XXL":3}','https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=85&auto=format&fit=crop"]','هودي شتوي دافئ ببطانة داخلية ناعمة ومقاوم للرياح.','Warm winter hoodie with soft inner lining.',0,strftime('%s','now')*1000),
('hoodie-winter','كحلي','#1e3a5f','هودي شتوي','Winter Hoodie','clothes',650,12,'🧥','#fde68a',1,16,'{"M":4,"L":6,"XL":4,"XXL":2}','https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&q=85&auto=format&fit=crop"]','هودي شتوي دافئ ببطانة داخلية ناعمة ومقاوم للرياح.','Warm winter hoodie with soft inner lining.',1,strftime('%s','now')*1000),
('hoodie-winter','رمادي','#6b7280','هودي شتوي','Winter Hoodie','clothes',650,12,'🧥','#fde68a',1,10,'{"M":3,"L":4,"XL":2,"XXL":1}','https://images.unsplash.com/photo-1578587018452-892bacefd3b2?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1578587018452-892bacefd3b2?w=800&q=85&auto=format&fit=crop"]','هودي شتوي دافئ ببطانة داخلية ناعمة ومقاوم للرياح.','Warm winter hoodie with soft inner lining.',2,strftime('%s','now')*1000),
('powerbank-10000','أسود','#111111','باور بانك 10000mAh','Power Bank 10000mAh','electronics',320,18,'🔋','#bfdbfe',1,40,'{}','https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop"]','باور بانك سعة 10000 ملي أمبير مع شحن سريع ومنفذين.','10000mAh power bank with fast charging and dual ports.',0,strftime('%s','now')*1000),
('powerbank-10000','أبيض','#f0f0f0','باور بانك 10000mAh','Power Bank 10000mAh','electronics',320,18,'🔋','#bfdbfe',1,30,'{}','https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=85&auto=format&fit=crop"]','باور بانك سعة 10000 ملي أمبير مع شحن سريع ومنفذين.','10000mAh power bank with fast charging and dual ports.',1,strftime('%s','now')*1000),
('powerbank-5000','أسود','#111111','باور بانك 5000mAh','Power Bank 5000mAh','electronics',180,10,'🔋','#bbf7d0',1,50,'{}','https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?w=800&q=85&auto=format&fit=crop"]','باور بانك خفيف سعة 5000 ملي أمبير مناسب للجيب.','Lightweight 5000mAh pocket power bank.',0,strftime('%s','now')*1000),
('powerbank-5000','أزرق','#2563eb','باور بانك 5000mAh','Power Bank 5000mAh','electronics',180,10,'🔋','#bbf7d0',1,40,'{}','https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop"]','باور بانك خفيف سعة 5000 ملي أمبير مناسب للجيب.','Lightweight 5000mAh pocket power bank.',1,strftime('%s','now')*1000),
('cap-cotton','أسود','#111111','كابا قطنية','Cotton Cap','acc',150,8,'🧢','#fecaca',1,18,'{}','https://images.unsplash.com/photo-1588850561407-ed78c456e2c0?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1588850561407-ed78c456e2c0?w=800&q=85&auto=format&fit=crop"]','كابا قطنية أنيقة قابلة للتعديل.','Stylish adjustable cotton cap.',0,strftime('%s','now')*1000),
('cap-cotton','أبيض','#f5f5f5','كابا قطنية','Cotton Cap','acc',150,8,'🧢','#fecaca',1,15,'{}','https://images.unsplash.com/photo-1521369909029-2afed882baee?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1521369909029-2afed882baee?w=800&q=85&auto=format&fit=crop"]','كابا قطنية أنيقة قابلة للتعديل.','Stylish adjustable cotton cap.',1,strftime('%s','now')*1000),
('cap-cotton','كحلي','#1e3a5f','كابا قطنية','Cotton Cap','acc',150,8,'🧢','#fecaca',1,14,'{}','https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?w=800&q=85&auto=format&fit=crop"]','كابا قطنية أنيقة قابلة للتعديل.','Stylish adjustable cotton cap.',2,strftime('%s','now')*1000),
('cap-cotton','بيج','#d4a574','كابا قطنية','Cotton Cap','acc',150,8,'🧢','#fecaca',1,13,'{}','https://images.unsplash.com/photo-1534215754734-18e55d13e346?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1534215754734-18e55d13e346?w=800&q=85&auto=format&fit=crop"]','كابا قطنية أنيقة قابلة للتعديل.','Stylish adjustable cotton cap.',3,strftime('%s','now')*1000),
('headphones-bt','أسود','#111111','سماعة بلوتوث','Bluetooth Headphones','electronics',420,20,'🎧','#bfdbfe',1,30,'{}','https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=85&auto=format&fit=crop"]','سماعة رأس لاسلكية بجودة صوت عالية وبطارية طويلة.','Wireless headphones with rich sound and long battery.',0,strftime('%s','now')*1000),
('headphones-bt','أبيض','#f0f0f0','سماعة بلوتوث','Bluetooth Headphones','electronics',420,20,'🎧','#bfdbfe',1,25,'{}','https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800&q=85&auto=format&fit=crop"]','سماعة رأس لاسلكية بجودة صوت عالية وبطارية طويلة.','Wireless headphones with rich sound and long battery.',1,strftime('%s','now')*1000),
('smartwatch','أسود','#111111','ساعة ذكية','Smartwatch','electronics',1100,15,'⌚','#fde68a',1,15,'{}','https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=85&auto=format&fit=crop"]','ساعة ذكية لتتبع اللياقة والإشعارات.','Smartwatch for fitness tracking and notifications.',0,strftime('%s','now')*1000),
('smartwatch','فضي','#c0c0c0','ساعة ذكية','Smartwatch','electronics',1100,15,'⌚','#fde68a',1,13,'{}','https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=85&auto=format&fit=crop"]','ساعة ذكية لتتبع اللياقة والإشعارات.','Smartwatch for fitness tracking and notifications.',1,strftime('%s','now')*1000),
('backpack','أسود','#111111','حقيبة ظهر','Backpack','acc',480,18,'🎒','#bbf7d0',1,18,'{}','https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=85&auto=format&fit=crop"]','حقيبة ظهر عملية بسعة كبيرة وجيوب متعددة.','Practical backpack with large capacity.',0,strftime('%s','now')*1000),
('backpack','كحلي','#1e3a5f','حقيبة ظهر','Backpack','acc',480,18,'🎒','#bbf7d0',1,14,'{}','https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&q=85&auto=format&fit=crop"]','حقيبة ظهر عملية بسعة كبيرة وجيوب متعددة.','Practical backpack with large capacity.',1,strftime('%s','now')*1000),
('backpack','رمادي','#6b7280','حقيبة ظهر','Backpack','acc',480,18,'🎒','#bbf7d0',1,10,'{}','https://images.unsplash.com/photo-1590874103328-c17d4a1a0a0a?w=800&q=85&auto=format&fit=crop','["https://images.unsplash.com/photo-1590874103328-c17d4a1a0a0a?w=800&q=85&auto=format&fit=crop"]','حقيبة ظهر عملية بسعة كبيرة وجيوب متعددة.','Practical backpack with large capacity.',2,strftime('%s','now')*1000);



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

-- أدوات الإدارة الاحترافية
CREATE TABLE IF NOT EXISTS admin_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT, details TEXT DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON admin_activity(created_at DESC);
CREATE TABLE IF NOT EXISTS inventory_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, delta INTEGER NOT NULL, size TEXT DEFAULT '', note TEXT DEFAULT '', admin_id TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_product ON inventory_logs(product_id,created_at DESC);
CREATE TABLE IF NOT EXISTS store_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_at INTEGER NOT NULL);
